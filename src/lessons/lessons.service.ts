import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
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
const MAX_RESOURCE_SIZE = 20 * 1024 * 1024; // 20MB
const ALLOWED_RESOURCE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
  'application/x-zip-compressed',
];

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService) {}

  async addLessonResource(
    userId: string,
    lessonId: string,
    file: Express.Multer.File,
    title?: string,
  ) {
    if (!file) {
      throw new BadRequestException('Resource file is required');
    }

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
      throw new ForbiddenException('Not allowed to add lesson resources');
    }

    const { fileUrl, fileType } = this.uploadResourceFile(file);

    const resource = await this.prisma.lessonResource.create({
      data: {
        lessonId,
        title: title?.trim() || file.originalname,
        fileUrl,
        fileType,
        fileSize: file.size,
      },
    });

    return {
      success: true,
      message: 'Lesson resource uploaded successfully',
      data: resource,
    };
  }

  async getLessonResources(lessonId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    const resources = await this.prisma.lessonResource.findMany({
      where: { lessonId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: resources,
    };
  }

  async addLessonResourceLink(
    userId: string,
    lessonId: string,
    title: string,
    url: string,
  ) {
    if (!title?.trim()) {
      throw new BadRequestException('Resource title is required');
    }

    if (!url?.trim()) {
      throw new BadRequestException('Resource URL is required');
    }

    try {
      new URL(url);
    } catch {
      throw new BadRequestException('Invalid resource URL');
    }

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
      throw new ForbiddenException('Not allowed to add lesson resources');
    }

    const resource = await this.prisma.lessonResource.create({
      data: {
        lessonId,
        title: title.trim(),
        fileUrl: url.trim(),
        fileType: 'link',
        fileSize: 0,
      },
    });

    return {
      success: true,
      message: 'Lesson resource link added successfully',
      data: resource,
    };
  }

  async deleteLessonResource(userId: string, resourceId: string) {
    const resource = await this.prisma.lessonResource.findUnique({
      where: { id: resourceId },
      include: {
        lesson: {
          include: {
            section: {
              include: {
                course: { include: { teacher: true } },
              },
            },
          },
        },
      },
    });

    if (!resource) throw new NotFoundException('Lesson resource not found');

    if (resource.lesson.section.course.teacher.userId !== userId) {
      throw new ForbiddenException('Not allowed to delete lesson resources');
    }

    if (resource.fileUrl.startsWith('/uploads/')) {
      this.deleteFile(resource.fileUrl);
    }

    await this.prisma.lessonResource.delete({
      where: { id: resourceId },
    });

    return {
      success: true,
      message: 'Lesson resource deleted successfully',
    };
  }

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
      videoUrl = this.uploadVideo(video);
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
      videoUrl = this.uploadVideo(video);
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
        resources: true,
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

    for (const resource of lesson.resources) {
      if (resource.fileUrl.startsWith('/uploads/')) {
        this.deleteFile(resource.fileUrl);
      }
    }

    await this.prisma.lessonResource.deleteMany({
      where: { lessonId },
    });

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
  private uploadVideo(file: Express.Multer.File) {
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

  private uploadResourceFile(file: Express.Multer.File) {
    if (!ALLOWED_RESOURCE_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('Invalid resource file type');
    }

    if (file.size > MAX_RESOURCE_SIZE) {
      throw new BadRequestException('Resource file is too large');
    }

    const uploadDir = path.join(process.cwd(), 'uploads', 'documents');

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, fileName);

    fs.writeFileSync(filePath, file.buffer);

    return {
      fileUrl: `/uploads/documents/${fileName}`,
      fileType: this.mapResourceType(file.mimetype),
    };
  }

  private mapResourceType(mimeType: string): string {
    if (mimeType === 'application/pdf') return 'pdf';
    if (
      mimeType === 'application/msword' ||
      mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )
      return 'doc';
    if (
      mimeType === 'application/vnd.ms-powerpoint' ||
      mimeType ===
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    )
      return 'ppt';
    return 'zip';
  }

  async getLesson(id: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: {
        id: id,
      },
    });

    if (!lesson) throw new NotFoundException('No lesson found');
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
