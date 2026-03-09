import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { ReorderSectionsDto } from './dto/reorder-section.dto';
import { ReorderLessonsDto } from 'src/lessons/dto/lesson-reorder.dto';

@Injectable()
export class SectionsService {
  constructor(private prisma: PrismaService) {}

  async validateCourseOwnership(courseId: string, userId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    const teacher = await this.prisma.teacherProfile.findUnique({
      where: {
        userId: userId,
      },
    });

    if (!teacher)
      throw new NotFoundException(
        'you are not a teacher please sign up to be a teacher.',
      );

    if (!course) throw new NotFoundException('Course not found');

    if (course.teacherId !== teacher?.id) {
      throw new ForbiddenException('You do not own this course');
    }

    return course;
  }

  async getSection(id: string) {
    const section = await this.prisma.section.findUnique({
      where: {
        id: id,
      },
    });

    if (!section) throw new NotFoundException('No section found');

    return section;
  }

  async create(courseId: string, dto: CreateSectionDto, userId: string) {
    await this.validateCourseOwnership(courseId, userId);

    const section = await this.prisma.section.create({
      data: {
        courseId,
        title: dto.title,
        description: dto.description,
        order: dto.order,
      },
    });

    return section;
  }

  async update(id: string, dto: UpdateSectionDto, userId: string) {
    const section = await this.prisma.section.findUnique({
      where: { id },
      include: { course: true },
    });

    const teacher = await this.prisma.teacherProfile.findUnique({
      where: {
        userId: userId,
      },
    });

    if (!teacher)
      throw new NotFoundException(
        'you are not a teacher please sign up to be a teacher.',
      );

    if (!section) throw new NotFoundException('Section not found');

    if (section.course.teacherId !== teacher?.id) {
      throw new ForbiddenException('Not allowed');
    }

    return this.prisma.section.update({
      where: { id },
      data: dto,
    });
  }

  async delete(id: string, userId: string) {
    const section = await this.prisma.section.findUnique({
      where: { id },
      include: { course: true },
    });

    if (!section) throw new NotFoundException('Section not found');

    const teacher = await this.prisma.teacherProfile.findUnique({
      where: {
        userId: userId,
      },
    });

    if (!teacher)
      throw new NotFoundException(
        'you are not a teacher please sign up to be a teacher.',
      );

    if (section.course.teacherId !== teacher.id) {
      throw new ForbiddenException('Not allowed');
    }

    await this.prisma.section.delete({
      where: { id },
    });

    return { message: 'Section deleted successfully' };
  }

  async reorder(dto: ReorderSectionsDto, userId: string) {
    for (const item of dto.sections) {
      const section = await this.prisma.section.findUnique({
        where: { id: item.id },
        include: { course: true },
      });

      if (!section) throw new NotFoundException('Section not found');

      const teacher = await this.prisma.teacherProfile.findUnique({
        where: {
          userId: userId,
        },
      });

      if (!teacher)
        throw new NotFoundException(
          'you are not a teacher please sign up to be a teacher.',
        );

      if (section.course.teacherId !== teacher.id) {
        throw new ForbiddenException('Not allowed');
      }

      await this.prisma.section.update({
        where: { id: item.id },
        data: { order: item.order },
      });
    }

    return { message: 'Sections reordered successfully' };
  }

  async getAllSections(courseId: string) {
    const course = await this.prisma.course.findUnique({
      where: {
        id: courseId,
      },
      include: {
        sections: {
          orderBy: {
            order: 'asc',
          },
          include: {
            lessons: {
              orderBy: {
                order: 'asc',
              },
              include: {
                resources: true,
              },
            },
            quiz: {
              include: {
                questions: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return {
      courseId: course.id,
      courseTitle: course.title,
      sections: course.sections,
    };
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

    const lessonIds = dto.lessons.map((l) => l.id);

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: lessonIds } },
      include: {
        section: {
          include: {
            course: true,
          },
        },
      },
    });

    if (lessons.length !== lessonIds.length) {
      throw new NotFoundException('Some lessons not found');
    }

    for (const lesson of lessons) {
      if (lesson.section.course.teacherId !== teacher.id) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Update orders
    await Promise.all(
      dto.lessons.map((item) =>
        this.prisma.lesson.update({
          where: { id: item.id },
          data: { order: item.order },
        }),
      ),
    );

    return { message: 'Lessons reordered successfully' };
  }
}
