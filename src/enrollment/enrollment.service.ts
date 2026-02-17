import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EnrollmentService {
  constructor(private prisma: PrismaService) {}

  async enroll(courseId: string, userId: string) {
    //Find course with sections + lessons
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: {
          include: {
            lessons: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    //Course must be published
    if (course.status !== 'PUBLISHED') {
      throw new ForbiddenException('Course is not available for enrollment');
    }

    // Must be free
    if (course.price > 0) {
      throw new BadRequestException(
        'This course is paid. Please complete payment to enroll.',
      );
    }

    // Prevent duplicate enrollment
    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId: courseId,
        },
      },
    });

    if (existingEnrollment) {
      throw new BadRequestException('You are already enrolled in this course');
    }

    //  Create enrollment + initialize progress (transaction)
    const enrollment = await this.prisma.$transaction(async (tx) => {
      // Create enrollment
      const newEnrollment = await tx.enrollment.create({
        data: {
          studentId: userId,
          courseId: courseId,
          progress: 0,
          status: 'active',
        },
      });

      // Collect all lessons
      const lessons = course.sections.flatMap((section) =>
        section.lessons.map((lesson) => lesson.id),
      );

      // Initialize lesson progress
      if (lessons.length > 0) {
        await tx.lessonProgress.createMany({
          data: lessons.map((lessonId) => ({
            enrollmentId: newEnrollment.id,
            lessonId: lessonId,
          })),
        });
      }

      // Update total enrollments count
      await tx.course.update({
        where: { id: courseId },
        data: {
          totalEnrollments: {
            increment: 1,
          },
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
}
