import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ReviewcourseService {
  constructor(private prisma: PrismaService) {}

  async reviewCourse(courseId: string, userId: string) {
    //Find teacher profile
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new ForbiddenException('You must be a teacher to publish a course');
    }

    if (teacher.status !== 'APPROVED') {
      throw new ForbiddenException('Your teacher account is not approved');
    }

    // Find course with content
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: {
          include: {
            lessons: true,
            quiz: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Ownership check
    if (course.teacherId !== teacher.id) {
      throw new ForbiddenException('You do not own this course');
    }

    //Validate course is in DRAFT or REJECTED
    if (course.status !== 'DRAFT' && course.status !== 'REJECTED') {
      throw new BadRequestException(
        'Only draft or rejected courses can be submitted for review',
      );
    }

    // Validate required fields
    if (
      !course.description ||
      !course.thumbnailUrl ||
      !course.title ||
      !course.educationalLevel
    ) {
      throw new BadRequestException('Please fill all the required fields');
    }

    //Validate sections exist
    if (!course.sections.length) {
      throw new BadRequestException('Course must have at least one section');
    }

    //Validate each section has lessons or a quiz
    const hasEmptySection = course.sections.some(
      (section) => section.lessons.length === 0 && !section.quiz,
    );

    if (hasEmptySection) {
      throw new BadRequestException(
        'Each section must contain at least one lesson or a quiz as a final exam',
      );
    }

    //  Update course status
    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        status: 'PENDING_REVIEW',
        publishedAt: new Date(),
      },
    });

    //  Send notification to admins
    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN' },
    });

    await this.prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        title: 'New Course Awaiting Approval',
        message: `The course "${course.title}" has been submitted. Please review it for publishing.`,
        type: 'COURSE',
      })),
    });

    await this.prisma.notification.createMany({
      data: {
        userId: userId,
        title: 'Course Under Review',
        message: `Your course "${course.title}" is currently under review. We will notify you once it is published.`,
        type: 'COURSE',
      },
    });

    return {
      success: true,
      message: 'Course sent for review.',
      data: {
        id: updatedCourse.id,
        title: updatedCourse.title,
        status: updatedCourse.status,
        publishedAt: updatedCourse.publishedAt,
      },
    };
  }
}
