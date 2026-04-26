import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressStatus, QuizAttemptStatus } from 'generated/prisma/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { CertificateService } from '../certificate/certificate.service';

@Injectable()
export class ProgressService {
  private readonly logger = new Logger(ProgressService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private certificateService: CertificateService,
  ) {}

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
      throw new ForbiddenException('You are not enrolled in this course');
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

    const progressStats = await this.calculateCourseProgress(
      userId,
      courseId,
      enrollment.id,
    );

    return {
      success: true,
      message: 'Lesson marked as completed',
      data: {
        enrollmentId: enrollment.id,
        lessonId,
        status: 'COMPLETED',
        progress: progressStats.progress,
        totalCompleted: progressStats.completedItems,
        totalLessons: progressStats.totalItems,
      },
    };
  }

  async calculateCourseProgress(
    userId: string,
    courseId: string,
    enrollmentId: string,
  ) {
    // Count total published lessons
    const totalLessons = await this.prisma.lesson.count({
      where: { section: { courseId } },
    });

    // Count completed lessons for the enrollment
    const totalCompletedLessons = await this.prisma.lessonProgress.count({
      where: {
        enrollmentId,
        status: ProgressStatus.COMPLETED,
      },
    });

    // Get all non-practice quizzes for the course
    const quizzes = await this.prisma.quiz.findMany({
      where: {
        section: { courseId },
        type: { not: 'PRACTICE' },
      },
      select: { id: true, passScore: true },
    });

    let passedQuizzesCount = 0;
    for (const quiz of quizzes) {
      const passedAttempt = await this.prisma.quizAttempt.findFirst({
        where: {
          studentId: userId,
          quizId: quiz.id,
          score: { gte: quiz.passScore },
          status: QuizAttemptStatus.COMPLETED,
        },
      });
      if (passedAttempt) passedQuizzesCount++;
    }

    const totalQuizzes = quizzes.length;
    const totalItems = totalLessons + totalQuizzes;
    const completedItems = totalCompletedLessons + passedQuizzesCount;

    const progress =
      totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
    });

    if (!enrollment) return { progress: 0, completedItems: 0, totalItems: 0 };

    // Only update if changed or marked as completed
    await this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: {
        progress,
        status: progress === 100 ? 'completed' : enrollment.status,
        completedAt:
          progress === 100 && !enrollment.completedAt
            ? new Date()
            : enrollment.completedAt,
      },
    });

    if (progress === 100 && enrollment.progress !== 100) {
      try {
        const course = await this.prisma.course.findUnique({
          where: { id: courseId },
          select: { title: true },
        });
        if (course) {
          await this.notificationsService.sendCourseCompletion(
            userId,
            course.title,
            courseId,
          );
        }

        // Proactively generate certificate
        try {
          await this.certificateService.generateCertificate(
            enrollmentId,
            userId,
          );
          this.logger.log(
            `Certificate generated for user ${userId} on completion of course ${courseId}`,
          );
        } catch (certError) {
          // We don't want to fail the whole progress update if certificate generation fails
          // maybe due to missing assets or final exam not yet passed (though 100% progress usually implies passed)
          this.logger.error(
            `Auto-certificate generation failed for user ${userId}:`,
            certError,
          );
        }
      } catch (error) {
        this.logger.error(
          `Failed to send course completion notification for course ${courseId} to user ${userId}:`,
          error,
        );
      }
    }

    return {
      progress,
      completedItems,
      totalItems,
      totalCompletedLessons,
      totalLessons,
      passedQuizzesCount,
      totalQuizzes,
    };
  }
}
