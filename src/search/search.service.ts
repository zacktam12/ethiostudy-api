import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SearchCourseDto } from './dto/search-course.dto';
import { CourseStatus } from 'generated/prisma/client';
import { FileService } from '../file/file.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService, private readonly fileService: FileService) {}

  async searchCourses(dto: SearchCourseDto) {
    const { q, category, educationalLevel, page = 1, limit = 10 } = dto;

    const skip = (page - 1) * limit;

    // Remove special characters
    const searchTerm = q.replace(/[^\w\s]/gi, '');

    const whereClause: any = {
      status: CourseStatus.PUBLISHED,
      AND: [
        {
          OR: [
            { title: { contains: searchTerm, mode: 'insensitive' } },
            { description: { contains: searchTerm, mode: 'insensitive' } },
            {
              teacher: {
                user: {
                  OR: [
                    {
                      firstName: { contains: searchTerm, mode: 'insensitive' },
                    },
                    { lastName: { contains: searchTerm, mode: 'insensitive' } },
                  ],
                },
              },
            },
          ],
        },
      ],
    };

    if (category) {
      whereClause.category = {
        slug: category,
      };
    }

    if (educationalLevel) {
      whereClause.educationalLevel = educationalLevel;
    }

    const [courses, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where: whereClause,
        include: {
          teacher: {
            include: {
              user: true,
            },
          },
          category: true,
        },
        skip,
        take: limit,
        orderBy: {
          totalEnrollments: 'desc', // popularity ranking
        },
      }),
      this.prisma.course.count({ where: whereClause }),
    ]);

    // Compute simple relevance score
    const results = courses.map((course) => {
      let relevanceScore = 0;

      if (course.title.toLowerCase().includes(searchTerm.toLowerCase()))
        relevanceScore += 0.6;

      if (course.description.toLowerCase().includes(searchTerm.toLowerCase()))
        relevanceScore += 0.3;

      if (
        `${course.teacher.user.firstName} ${course.teacher.user.lastName}`
          .toLowerCase()
          .includes(searchTerm.toLowerCase())
      )
        relevanceScore += 0.1;

      return {
        id: course.id,
        title: course.title,
        description: course.shortDescription || course.description,
        relevanceScore: Number(relevanceScore.toFixed(2)),
        thumbnailUrl: this.fileService.resolveUrl(course.thumbnailUrl),
        price: course.discountPrice || course.price,
        rating: course.totalRating,
        teacher: {
          name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
        },
      };
    });

    // FACETS

    const categoryFacets = await this.prisma.course.groupBy({
      by: ['categoryId'],
      where: { status: CourseStatus.PUBLISHED },
      _count: { categoryId: true },
    });

    const levelFacets = await this.prisma.course.groupBy({
      by: ['educationalLevel'],
      where: { status: CourseStatus.PUBLISHED },
      _count: { educationalLevel: true },
    });

    const categories = await this.prisma.category.findMany({
      where: {
        id: {
          in: categoryFacets.map((c) => c.categoryId),
        },
      },
    });

    return {
      success: true,
      data: {
        query: q,
        results,
        facets: {
          categories: categories.map((cat) => {
            const count = categoryFacets.find((c) => c.categoryId === cat.id)
              ?._count.categoryId;

            return {
              name: cat.name,
              slug: cat.slug,
              count: count || 0,
            };
          }),
          educationalLevels: levelFacets.map((lvl) => ({
            name: lvl.educationalLevel,
            count: lvl._count.educationalLevel,
          })),
        },
        pagination: {
          total,
          page,
          limit,
        },
      },
    };
  }
}
