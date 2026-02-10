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
}
