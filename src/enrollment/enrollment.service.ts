import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';
import { ProgressStatus } from 'generated/prisma/enums';
import { ListEnrollmentsDto } from './dto/list-enrollments.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { FileService } from '../file/file.service';

@Injectable()
export class EnrollmentService {
  private readonly logger = new Logger(EnrollmentService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private readonly fileService: FileService,
  ) {}

  async enroll(courseId: string, userId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: {
          include: { lessons: true },
        },
        teacher: true,
      },
    });

    if (!course) throw new NotFoundException('Course not found');

    if (course.status !== 'PUBLISHED')
      throw new ForbiddenException('Course not available');

    // Prevent duplicate enrollment
    const existing = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId,
        },
      },
    });

    if (existing)
      throw new BadRequestException('Already enrolled in this course');

    // FREE COURSE
    if (course.price === 0) {
      return this.handleFreeEnrollment(course, userId);
    }
    // PAID COURSE
    return this.handlePaidEnrollment(course, userId);
  }

  // FREE ENROLLMENT
  private async handleFreeEnrollment(course: any, userId: string) {
    const enrollment = await this.prisma.$transaction(async (tx) => {
      const newEnrollment = await tx.enrollment.create({
        data: {
          studentId: userId,
          courseId: course.id,
          progress: 0,
          status: 'active',
        },
      });

      const lessons = course.sections.flatMap((s) =>
        s.lessons.map((l) => l.id),
      );

      if (lessons.length) {
        await tx.lessonProgress.createMany({
          data: lessons.map((lessonId) => ({
            enrollmentId: newEnrollment.id,
            lessonId,
          })),
        });
      }

      await tx.course.update({
        where: { id: course.id },
        data: {
          totalEnrollments: { increment: 1 },
        },
      });

      return newEnrollment;
    });

    // Send course enrollment confirmation notification
    try {
      await this.notificationsService.sendEnrollmentConfirmation(
        userId,
        course.title,
        course.id,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send enrollment confirmation for course ${course.id} to user ${userId}:`,
        error,
      );
    }

    return {
      success: true,
      message: 'Enrollment successful',
      data: {
        enrollmentId: enrollment.id,
        courseId: enrollment.courseId,
        status: 'ACTIVE',
        progress: enrollment.progress,
        enrolledAt: enrollment.createdAt,
      },
    };
  }

  // PAID ENROLLMENT
  private async handlePaidEnrollment(course: any, userId: string) {
    const txRef = `tx_${randomUUID()}`;

    const enrollment = await this.prisma.$transaction(async (tx) => {
      //  Create enrollment with PENDING status
      const newEnrollment = await tx.enrollment.create({
        data: {
          studentId: userId,
          courseId: course.id,
          status: 'pending',
          progress: 0,
        },
      });

      // Calculate platform fee & teacher earning
      const commissionRate = 15; // 15%
      const platformFee = (course.price * commissionRate) / 100;
      const teacherEarning = course.price - platformFee;

      //  Create payment record
      await tx.payment.create({
        data: {
          enrollmentId: newEnrollment.id,
          amount: course.price,
          commissionRate,
          platformFee,
          teacherEarning,
          chapaTxRef: txRef,
          status: 'PENDING',
          currency: 'ETB',
          teacherProfileId: course.teacherId,
        },
      });

      return newEnrollment;
    });

    // Generate Chapa Payment URL
    const paymentUrl = `https://api.chapa.co/checkout/${txRef}`;

    return {
      success: true,
      message: 'Payment required',
      data: {
        enrollmentId: enrollment.id,
        paymentUrl,
        amount: course.price,
        currency: 'ETB',
      },
    };
  }

  async getEnrollmentProgress(enrollmentId: string, userId: string) {
    // Fetch enrollment
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        course: {
          include: {
            sections: {
              include: {
                lessons: true,
              },
            },
          },
        },
        lessonProgress: true,
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    // Ensure ownership
    if (enrollment.studentId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    //  Flatten all lessons
    const lessons = enrollment.course.sections.flatMap(
      (section) => section.lessons,
    );

    const totalLessons = lessons.length;

    // Map lesson progress
    const lessonProgressMap = new Map(
      enrollment.lessonProgress.map((lp) => [lp.lessonId, lp]),
    );

    const detailedLessons = lessons.map((lesson) => {
      const progress = lessonProgressMap.get(lesson.id);

      return {
        lessonId: lesson.id,
        title: lesson.title,
        status: progress?.status || 'NOT_STARTED',
        watchedDuration: progress?.watchedDuration || 0,
        completedAt: progress?.completedAt || null,
      };
    });

    // Calculate completed lessons
    const completedLessons = enrollment.lessonProgress.filter(
      (lp) => lp.status === ProgressStatus.COMPLETED,
    ).length;

    // Calculate time spent
    const timeSpent = enrollment.lessonProgress.reduce(
      (total, lp) => total + (lp.watchedDuration || 0),
      0,
    );

    //  Calculate progress %
    const progress =
      totalLessons === 0
        ? 0
        : Math.round((completedLessons / totalLessons) * 100);

    return {
      success: true,
      data: {
        enrollmentId: enrollment.id,
        courseId: enrollment.courseId,
        progress,
        completedLessons,
        totalLessons,
        timeSpent,
        lessons: detailedLessons,
      },
    };
  }
  async listEnrollments(userId: string, query: ListEnrollmentsDto) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const where: any = {
      studentId: userId,
    };

    if (query.status) {
      where.status = query.status;
    }

    const total = await this.prisma.enrollment.count({
      where,
    });

    const enrollments = await this.prisma.enrollment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        course: {
          include: {
            teacher: {
              include: {
                user: true,
              },
            },
          },
        },
      },
    });

    const formatted = enrollments.map((enrollment) => ({
      id: enrollment.id,
      course: {
        id: enrollment.course.id,
        title: enrollment.course.title,
        thumbnailUrl: this.fileService.resolveUrl(enrollment.course.thumbnailUrl),
        teacher: {
          name: enrollment.course.teacher?.user
            ? `${enrollment.course.teacher.user.firstName} ${enrollment.course.teacher.user.lastName}`
            : 'Unknown',
        },
      },
      status: enrollment.status,
      progress: enrollment.progress,
      enrolledAt: enrollment.createdAt,
      lastAccessedAt: enrollment.updatedAt,
    }));

    return {
      success: true,
      data: {
        enrollments: formatted,
        pagination: {
          total,
          page,
          limit,
        },
      },
    };
  }
}
