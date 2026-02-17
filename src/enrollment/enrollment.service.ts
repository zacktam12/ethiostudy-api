import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';

@Injectable()
export class EnrollmentService {
  constructor(private prisma: PrismaService) {}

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
}
