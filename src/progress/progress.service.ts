import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressStatus } from 'generated/prisma/enums';


@Injectable()
export class ProgressService {
  constructor(private prisma: PrismaService) {}

  async markLessonComplete(
    lessonId: string,
    watchedDuration: number,
    userId: string,
  ) {
    // Find lesson + course
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        section: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    const courseId = lesson.section.courseId;

    // Check enrollment
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId,
        },
      },
    });

    if (!enrollment || enrollment.status !== 'active') {
      throw new ForbiddenException(
        'You are not enrolled in this course',
      );
    }

    // Update lesson progress
    await this.prisma.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId,
        },
      },
      update: {
        status: ProgressStatus.COMPLETED,
        watchedDuration,
        completedAt: new Date(),
        lastAccessed: new Date(),
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId,
        status: ProgressStatus.COMPLETED,
        watchedDuration,
        completedAt: new Date(),
      },
    });

    // Count total lessons
    const totalLessons = await this.prisma.lesson.count({
      where: {
        section: {
          courseId,
        },
      },
    });

    // Count completed lessons
    const totalCompleted = await this.prisma.lessonProgress.count({
      where: {
        enrollmentId: enrollment.id,
        status: ProgressStatus.COMPLETED,
      },
    });

    // Calculate percentage
    const progress =
      totalLessons === 0
        ? 0
        : Math.round((totalCompleted / totalLessons) * 100);

    // Update enrollment progress
    await this.prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        progress,
        completedAt:
          progress === 100 ? new Date() : undefined,
      },
    });

    return {
      success: true,
      message: 'Lesson marked as completed',
      data: {
        enrollmentId: enrollment.id,
        lessonId,
        status: 'COMPLETED',
        progress,
        totalCompleted,
        totalLessons,
      },
    };
  }
}
