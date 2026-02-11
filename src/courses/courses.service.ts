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

import { PrismaService } from 'src/prisma/prisma.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CourseStatus } from 'generated/prisma/enums';

export interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async createCourse(
    userId: string,
    dto: CreateCourseDto,
    thumbnail?: MulterFile,
    previewVideo?: MulterFile,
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

    if (!fs.existsSync(courseUploadDir)) fs.mkdirSync(courseUploadDir, { recursive: true });

    const saveFile = (file: MulterFile, folder: string) => {
      const ext = path.extname(file.originalname);
      const fileName = `${randomUUID()}${ext}`;
      const filePath = path.join(folder, fileName);
      fs.writeFileSync(filePath, file.buffer);
      return `/uploads/courses/${course.id}/${fileName}`;
    };

    let thumbnailUrl: string | null = null;
    let previewVideoUrl: string | null = null;

    if (thumbnail) thumbnailUrl = saveFile(thumbnail, courseUploadDir);
    if (previewVideo) previewVideoUrl = saveFile(previewVideo, courseUploadDir);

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


async getCourseById(courseId: string) {
  // Fetch course with all relations
  const course = await this.prisma.course.findUnique({
    where: { id: courseId },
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
          lessons: true,
        },
      },
      enrollments: true,
      ratings: true,
    },
  });

  if (!course) {
    throw new NotFoundException('Course not found');
  }


  // Calculate totals
  let totalLessons = 0;
  let totalDurationSeconds = 0;

  const formattedSections = course.sections.map((section) => {
    const lessonCount = section.lessons.length;
    totalLessons += lessonCount;

    const sectionDuration = section.lessons.reduce(
      (sum, lesson) => sum + (lesson.duration ?? 0),
      0,
    );
    totalDurationSeconds += sectionDuration;

    const hours = Math.floor(sectionDuration / 3600);
    const minutes = Math.floor((sectionDuration % 3600) / 60);

    return {
      id: section.id,
      title: section.title,
      lessons: lessonCount,
      duration: `${hours}h ${minutes}m`,
    };
  });

  const totalHours = Math.floor(totalDurationSeconds / 3600);
  const totalMinutes = Math.floor((totalDurationSeconds % 3600) / 60);

  const averageRating =
    course.ratings.length > 0
      ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
        course.ratings.length
      : 0;

  // Calculate total students taught by this teacher
  const totalStudents = course.teacher.courses.reduce(
    (sum, c) => sum + c.enrollments.length,
    0,
  );

  // Format response
  return {
    success: true,
    data: {
      id: course.id,
      title: course.title,
      description: course.description,
      shortDescription: course.shortDescription,
      price: course.price,
      discountPrice: course.discountPrice,
      totalRating: Number(averageRating.toFixed(1)),
      totalEnrollments: course.enrollments.length,
      totalLessons,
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
        headline: course.teacher.headline,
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

}
