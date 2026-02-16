import {
  BadRequestException,
  Body,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Patch,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { ReorderLessonsDto } from './dto/lesson-reorder.dto';

const MAX_VIDEO_SIZE = 500 * 1024 * 1024; // 500MB
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/mkv'];

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService) {}

  // =============================
  // CREATE LESSON
  // =============================
  async createLesson(
    userId: string,
    sectionId: string,
    dto: CreateLessonDto,
    video?: Express.Multer.File,
  ) {
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        course: {
          include: { teacher: true },
        },
      },
    });


    if (!section) throw new NotFoundException('Section not found');

    if (section.course.teacher.userId !== userId) {
      throw new ForbiddenException('Not allowed to add lessons');
    }

    // Handle ordering (shift lessons down if needed)
    await this.prisma.lesson.updateMany({
      where: {
        sectionId,
        order: { gte: dto.order },
      },
      data: {
        order: { increment: 1 },
      },
    });

    let videoUrl: string | null = null;

    if (video) {
      videoUrl = await this.uploadVideo(video);
    }

    const lesson = await this.prisma.lesson.create({
      data: {
        sectionId,
        title: dto.title,
        description: dto.description,
        article: dto.article,
        duration: dto.duration,
        order: dto.order,
        isFree: dto.isFree ?? false,
        videoUrl,
      },
    });

    return {
      success: true,
      message: 'Lesson created successfully',
      data: lesson,
    };
  }

  // =============================
  // UPDATE LESSON
  // =============================
  async updateLesson(
    userId: string,
    lessonId: string,
    dto: UpdateLessonDto,
    video?: Express.Multer.File,
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        section: {
          include: {
            course: { include: { teacher: true } },
          },
        },
      },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    if (lesson.section.course.teacher.userId !== userId) {
      throw new ForbiddenException('Not allowed to update lesson');
    }

    let videoUrl = lesson.videoUrl;

    if (video) {
      if (videoUrl) this.deleteFile(videoUrl);
      videoUrl = await this.uploadVideo(video);
    }

    const updated = await this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...dto,
        videoUrl,
      },
    });

    return {
      success: true,
      message: 'Lesson updated successfully',
      data: updated,
    };
  }

  // =============================
  // DELETE LESSON
  // =============================
  async deleteLesson(userId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        section: {
          include: {
            course: { include: { teacher: true } },
          },
        },
      },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    if (lesson.section.course.teacher.userId !== userId) {
      throw new ForbiddenException('Not allowed to delete lesson');
    }

    if (lesson.videoUrl) {
      this.deleteFile(lesson.videoUrl);
    }

    await this.prisma.lesson.delete({
      where: { id: lessonId },
    });

    return {
      success: true,
      message: 'Lesson deleted successfully',
    };
  }

  // =============================
  // VIDEO HELPERS
  // =============================
  private async uploadVideo(file: Express.Multer.File) {
    if (!ALLOWED_VIDEO_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('Invalid video type');
    }

    if (file.size > MAX_VIDEO_SIZE) {
      throw new BadRequestException('Video too large');
    }

    const uploadDir = path.join(process.cwd(), 'uploads', 'lessons');

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, fileName);

    fs.writeFileSync(filePath, file.buffer);

    return `/uploads/lessons/${fileName}`;
  }

  private deleteFile(fileUrl: string) {
    const filePath = path.join(
      process.cwd(),
      fileUrl.replace('/uploads/', 'uploads/'),
    );

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  async getLesson(id: string){
    const lesson = await this.prisma.lesson.findUnique({
      where: {
        id: id
      }
    });

    if(!lesson) throw new NotFoundException("No lesson found");
    return lesson;
  }

async getAllLessons(sectionId: string) {
  const section = await this.prisma.section.findUnique({
    where: {
      id: sectionId,
    },
    include: {
      lessons: {
        orderBy: {
          order: 'asc',
        },
      },
    },
  });

  if (!section) {
    throw new NotFoundException('Section not found');
  }

  return section.lessons;
}




async reorderLessons(dto: ReorderLessonsDto, userId: string) {
  const teacher = await this.prisma.teacherProfile.findUnique({
    where: { userId },
  });

  if (!teacher) {
    throw new NotFoundException(
      'You are not a teacher. Please sign up to be a teacher.',
    );
  }

  for (const item of dto.lessons) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: item.id },
      include: {
        section: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    if (lesson.section.course.teacherId !== teacher.id) {
      throw new ForbiddenException('Not allowed');
    }

    await this.prisma.lesson.update({
      where: { id: item.id },
      data: { order: item.order },
    });
  }

  return { message: 'Lessons reordered successfully' };
}




}
