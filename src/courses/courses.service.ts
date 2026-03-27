import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import slugify from 'slugify';

import 'multer';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { GetCoursesDto, SortOption } from './dto/get-courses.dto';
import { CourseStatus } from 'generated/prisma/enums';
import { Prisma } from '../../generated/prisma/client';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async createCourse(
    userId: string,
    dto: CreateCourseDto,
    thumbnail?: Express.Multer.File,
    previewVideo?: Express.Multer.File,
  ) {
    // Validate teacher profile
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!teacher) throw new ForbiddenException('Teacher profile not found');
    if (teacher.status !== 'APPROVED')
      throw new ForbiddenException('Teacher is not approved');
    // Validate category
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) throw new NotFoundException('Category not found');

    // Generate unique slug

    const baseSlug = slugify(dto.title, { lower: true, strict: true });
    let slug = baseSlug;
    let counter = 1;

    while (await this.prisma.course.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter++}`;
    }

    // Create course first (without file URLs)

    //get lesson and get section
    const course = await this.prisma.course.create({
      data: {
        teacherId: teacher.id,
        categoryId: dto.categoryId,
        title: dto.title,
        slug,
        description: dto.description,
        shortDescription: dto.shortDescription,
        price: dto.price,
        discountPrice: dto.discountPrice,
        educationalLevel: dto.educationalLevel,
        gradeLevel: dto.gradeLevel,
        requirements: dto.requirements ?? [],
        learningOutcomes: dto.learningOutcomes ?? [],
        status: CourseStatus.DRAFT,
      },
      include: { teacher: { include: { user: true } } },
    });

    // Save files to /uploads/courses/{courseId}/

    const courseUploadDir = path.join(
      process.cwd(),
      'uploads',
      'courses',
      course.id,
    );

    if (!fs.existsSync(courseUploadDir))
      fs.mkdirSync(courseUploadDir, { recursive: true });

    const saveFile = (
      file: Express.Multer.File,
      folder: string,
      allowedTypes: string[],
    ) => {
      // Check MIME type
      if (!allowedTypes.includes(file.mimetype)) {
        throw new BadRequestException(
          `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`,
        );
      }

      const ext = path.extname(file.originalname);
      const fileName = `${randomUUID()}${ext}`;
      const filePath = path.join(folder, fileName);
      fs.writeFileSync(filePath, file.buffer);
      return `/uploads/courses/${course.id}/${fileName}`;
    };

    let thumbnailUrl: string | null = null;
    let previewVideoUrl: string | null = null;
    if (previewVideo) {
      // Only allow video files
      previewVideoUrl = saveFile(previewVideo, courseUploadDir, [
        'video/mp4',
        'video/quicktime', // .mov
        'video/webm',
      ]);
    }

    if (thumbnail) {
      thumbnailUrl = saveFile(thumbnail, courseUploadDir, [
        'image/jpeg',
        'image/png',
        'image/webp',
      ]);
    }

    // Update course with file URLs

    const updatedCourse = await this.prisma.course.update({
      where: { id: course.id },
      data: { thumbnailUrl, previewVideoUrl },
      include: { teacher: { include: { user: true } } },
    });
    // Return response

    return {
      success: true,
      message: 'Course created successfully',
      data: {
        id: updatedCourse.id,
        title: updatedCourse.title,
        slug: updatedCourse.slug,
        description: updatedCourse.description,
        price: updatedCourse.price,
        status: updatedCourse.status,
        teacher: {
          name: `${updatedCourse.teacher.user.firstName} ${updatedCourse.teacher.user.lastName}`,
          headline: updatedCourse.teacher.headline,
        },
      },
    };
  }

  // async getCourseById(courseId: string) {
  //   // Fetch course with all relations
  //   const course = await this.prisma.course.findUnique({
  //     where: { id: courseId },
  //     include: {
  //       teacher: {
  //         include: {
  //           user: true,
  //           courses: {
  //             include: { enrollments: true },
  //           },
  //         },
  //       },
  //       category: true,
  //       sections: {
  //         include: {
  //           lessons: true,
  //         },
  //       },
  //       enrollments: true,
  //       ratings: true,
  //     },
  //   });

  //   if (!course) {
  //     throw new NotFoundException('Course not found');
  //   }

  //   // Calculate totals
  //   let totalLessons = 0;
  //   let totalDurationSeconds = 0;

  //   const formattedSections = course.sections.map((section) => {
  //     const lessonCount = section.lessons.length;
  //     totalLessons += lessonCount;

  //     const sectionDuration = section.lessons.reduce(
  //       (sum, lesson) => sum + (lesson.duration ?? 0),
  //       0,
  //     );
  //     totalDurationSeconds += sectionDuration;

  //     const hours = Math.floor(sectionDuration / 3600);
  //     const minutes = Math.floor((sectionDuration % 3600) / 60);

  //     return {
  //       id: section.id,
  //       title: section.title,
  //       lessons: lessonCount,
  //       duration: `${hours}h ${minutes}m`,
  //     };
  //   });

  //   const totalHours = Math.floor(totalDurationSeconds / 3600);
  //   const totalMinutes = Math.floor((totalDurationSeconds % 3600) / 60);

  //   const averageRating =
  //     course.ratings.length > 0
  //       ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
  //         course.ratings.length
  //       : 0;

  //   // Calculate total students taught by this teacher
  //   const totalStudents = course.teacher.courses.reduce(
  //     (sum, c) => sum + c.enrollments.length,
  //     0,
  //   );

  //   // Format response
  //   return {
  //     success: true,
  //     data: {
  //       id: course.id,
  //       title: course.title,
  //       description: course.description,
  //       shortDescription: course.shortDescription,
  //       price: course.price,
  //       discountPrice: course.discountPrice,
  //       totalRating: Number(averageRating.toFixed(1)),
  //       totalEnrollments: course.enrollments.length,
  //       totalLessons,
  //       totalDuration: `${totalHours}h ${totalMinutes}m`,
  //       educationalLevel: course.educationalLevel,
  //       gradeLevel: course.gradeLevel,
  //       requirements: course.requirements,
  //       learningOutcomes: course.learningOutcomes,
  //       thumbnailUrl: course.thumbnailUrl,
  //       previewVideoUrl: course.previewVideoUrl,
  //       status: course.status,
  //       publishedAt: course.publishedAt,
  //       teacher: {
  //         id: course.teacher.id,
  //         name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
  //         headline: course.teacher.headline,
  //         totalStudents,
  //       },
  //       category: {
  //         id: course.category.id,
  //         name: course.category.name,
  //         slug: course.category.slug,
  //       },
  //       sections: formattedSections,
  //     },
  //   };
  // }

  async getCourseById(identifier: string) {
    const course = await this.prisma.course.findFirst({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        teacher: {
          include: {
            user: true,
            courses: {
              include: { enrollments: true },
            },
          },
        },
        category: true,
        sections: {
          include: {
            lessons: {
              include: {
                resources: true, // needed for totalResources
              },
            },
            quiz: {
              select: { id: true }, // only existence check
            },
          },
        },
        enrollments: true,
        ratings: true,
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // ===============================
    // CALCULATIONS
    // ===============================

    let totalLessons = 0;
    let totalDurationSeconds = 0;
    let totalQuizzes = 0;
    let totalResources = 0;
    let totalArticles = 0;

    const formattedSections = course.sections.map((section) => {
      const lessonCount = section.lessons.length;
      totalLessons += lessonCount;

      if (section.quiz) {
        totalQuizzes++;
      }

      const sectionDuration = section.lessons.reduce((sum, lesson) => {
        // count resources
        totalResources += lesson.resources.length;

        // count articles
        if (lesson.article) {
          totalArticles++;
        }

        return sum + (lesson.duration ?? 0);
      }, 0);

      totalDurationSeconds += sectionDuration;

      const hours = Math.floor(sectionDuration / 3600);
      const minutes = Math.floor((sectionDuration % 3600) / 60);

      const formattedLessons = section.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        duration: lesson.duration,
        videoUrl: lesson.videoUrl,
        article: lesson.article,
        isPreview: lesson.isFree,
        order: lesson.order,
        resources: lesson.resources,
      }));

      return {
        id: section.id,
        title: section.title,
        description: section.description,
        order: section.order,
        lessons: formattedLessons,
        lessonCount,
        duration: `${hours}h ${minutes}m`,
        hasQuiz: !!section.quiz,
      };
    });

    const totalHours = Math.floor(totalDurationSeconds / 3600);
    const totalMinutes = Math.floor((totalDurationSeconds % 3600) / 60);

    const averageRating =
      course.ratings.length > 0
        ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
          course.ratings.length
        : 0;

    const totalStudents = course.teacher.courses.reduce(
      (sum, c) => sum + c.enrollments.length,
      0,
    );

    // ===============================
    // RESPONSE
    // ===============================

    return {
      success: true,
      data: {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        shortDescription: course.shortDescription,
        price: course.price,
        discountPrice: course.discountPrice,
        currency: 'ETB',

        totalRating: Number(averageRating.toFixed(1)),
        totalEnrollments: course.enrollments.length,

        totalLessons,
        totalQuizzes,
        totalResources, // ✅ added
        totalArticles, // ✅ added
        totalDuration: `${totalHours}h ${totalMinutes}m`,

        educationalLevel: course.educationalLevel,
        gradeLevel: course.gradeLevel,
        requirements: course.requirements,
        learningOutcomes: course.learningOutcomes,
        thumbnailUrl: course.thumbnailUrl,
        previewVideoUrl: course.previewVideoUrl,
        status: course.status,
        publishedAt: course.publishedAt,

        teacher: {
          id: course.teacher.id,
          name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
          avatarUrl: course.teacher.user.avatarUrl,
          headline: course.teacher.headline,
          bio: course.teacher.bio,
          totalStudents,
        },

        category: {
          id: course.category.id,
          name: course.category.name,
          slug: course.category.slug,
        },

        sections: formattedSections,
      },
    };
  }

  // for update course endpoint
  async updateCourse(
    userId: string,
    courseId: string,
    dto: UpdateCourseDto,
    thumbnail?: Express.Multer.File,
    previewVideo?: Express.Multer.File,
  ) {
    // 1. Check if course exists
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { teacher: true },
    });

    if (!course) throw new NotFoundException('Course not found');

    // 2. Validate ownership
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher || course.teacherId !== teacher.id) {
      throw new ForbiddenException(
        'You are not authorized to update this course',
      );
    }

    // 3. Validate Category if changing
    if (dto.categoryId && dto.categoryId !== course.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) throw new NotFoundException('Category not found');
    }

    // 4. Handle slug update if title check
    let slug = course.slug;
    if (dto.title && dto.title !== course.title) {
      const baseSlug = slugify(dto.title, { lower: true, strict: true });
      slug = baseSlug;
      let counter = 1;
      while (
        await this.prisma.course.findFirst({
          where: { slug, NOT: { id: courseId } },
        })
      ) {
        slug = `${baseSlug}-${counter++}`;
      }
    }

    // 5. Handle File Uploads
    const courseUploadDir = path.join(
      process.cwd(),
      'uploads',
      'courses',
      course.id,
    );
    if (!fs.existsSync(courseUploadDir))
      fs.mkdirSync(courseUploadDir, { recursive: true });

    const saveFile = (file: Express.Multer.File) => {
      const ext = path.extname(file.originalname);
      const fileName = `${randomUUID()}${ext}`;
      const filePath = path.join(courseUploadDir, fileName);
      fs.writeFileSync(filePath, file.buffer);
      return `/uploads/courses/${course.id}/${fileName}`;
    };

    const deleteFile = (fileUrl: string) => {
      const relativePath = fileUrl.replace('/uploads/courses/', '');
      const fullPath = path.join(
        process.cwd(),
        'uploads',
        'courses',
        relativePath,
      );

      if (fs.existsSync(fullPath)) {
        try {
          fs.unlinkSync(fullPath);
        } catch (e) {
          console.error(`Failed to delete file: ${fullPath}`, e);
        }
      }
    };

    let thumbnailUrl = course.thumbnailUrl;
    if (thumbnail) {
      if (course.thumbnailUrl) deleteFile(course.thumbnailUrl);
      thumbnailUrl = saveFile(thumbnail);
    }

    let previewVideoUrl = course.previewVideoUrl;
    if (previewVideo) {
      if (course.previewVideoUrl) deleteFile(course.previewVideoUrl);
      previewVideoUrl = saveFile(previewVideo);
    }

    // 6. Update Database
    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        ...dto,
        slug,
        thumbnailUrl,
        previewVideoUrl,
      },
      include: { teacher: { include: { user: true } } },
    });

    return {
      success: true,
      message: 'Course updated successfully',
      data: {
        id: updatedCourse.id,
        title: updatedCourse.title,
        slug: updatedCourse.slug,
        description: updatedCourse.description,
        price: updatedCourse.price,
        status: updatedCourse.status,
        thumbnailUrl: updatedCourse.thumbnailUrl,
        previewVideoUrl: updatedCourse.previewVideoUrl,
        updatedAt: updatedCourse.updatedAt,
        teacher: {
          name: `${updatedCourse.teacher.user.firstName} ${updatedCourse.teacher.user.lastName}`,
          headline: updatedCourse.teacher.headline,
        },
      },
    };
  }

  async listCourses(dto: GetCoursesDto) {
    const {
      category,
      level,
      minPrice,
      maxPrice,
      price,
      sort,
      search,
      page = 1,
      limit = 10,
    } = dto;

    const where: Prisma.CourseWhereInput = {
      status: CourseStatus.PUBLISHED,
    };

    if (category) {
      where.category = {
        slug: category,
      };
    }

    if (level) {
      where.educationalLevel = level;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    } else if (price !== undefined) {
      where.price = price;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Sorting
    const orderBy: Prisma.CourseOrderByWithRelationInput[] = [];

    if (sort) {
      switch (sort) {
        case SortOption.POPULARITY:
          orderBy.push({ totalEnrollments: 'desc' });
          break;
        case SortOption.RATING:
          orderBy.push({ totalRating: 'desc' });
          break;
        case SortOption.NEWEST:
          orderBy.push({ createdAt: 'desc' });
          break;
        case SortOption.PRICE_ASC:
          orderBy.push({ price: 'asc' });
          break;
        case SortOption.PRICE_DESC:
          orderBy.push({ price: 'desc' });
          break;
      }
    } else {
      orderBy.push({ createdAt: 'desc' }); // Default sort
    }

    // Pagination
    const skip = (page - 1) * limit;

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          teacher: {
            include: { user: true },
          },
          category: true,
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      success: true,
      data: {
        courses: courses.map((course) => ({
          id: course.id,
          title: course.title,
          slug: course.slug,
          price: course.price,
          rating: course.totalRating,
          enrollments: course.totalEnrollments,
          thumbnailUrl: course.thumbnailUrl,
          teacher: {
            name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
            headline: course.teacher.headline,
          },
          educationalLevel: course.educationalLevel, // Returning this as per requirements context (filters)
          category: {
            name: course.category.name,
            slug: course.category.slug,
          },
        })),
        pagination: {
          total,
          page,
          limit,
          totalPages,
        },
      },
    };
  }
}
