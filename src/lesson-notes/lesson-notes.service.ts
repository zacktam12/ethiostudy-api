import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLessonNoteDto } from './dto/create-lesson-note.dto';
import { UpdateLessonNoteDto } from './dto/update-lesson-note.dto';

@Injectable()
export class LessonNotesService {
  constructor(private prisma: PrismaService) {}

  async create(lessonId: string, userId: string, dto: CreateLessonNoteDto) {
    // 1. Check if lesson exists and get courseId
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { section: { select: { courseId: true } } },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    const courseId = lesson.section.courseId;

    // 2. Check enrollment
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId: userId,
        courseId,
      },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    // 3. Create note
    return this.prisma.lessonNote.create({
      data: {
        content: dto.content,
        timestamp: dto.timestamp,
        lessonId,
        studentId: userId,
      },
    });
  }

  async findAll(lessonId: string, userId: string) {
    return this.prisma.lessonNote.findMany({
      where: {
        lessonId,
        studentId: userId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async update(noteId: string, userId: string, dto: UpdateLessonNoteDto) {
    const note = await this.prisma.lessonNote.findUnique({
      where: { id: noteId },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    if (note.studentId !== userId) {
      throw new ForbiddenException('You can only update your own notes');
    }

    return this.prisma.lessonNote.update({
      where: { id: noteId },
      data: { ...dto },
    });
  }

  async remove(noteId: string, userId: string) {
    const note = await this.prisma.lessonNote.findUnique({
      where: { id: noteId },
    });

    if (!note) {
      throw new NotFoundException('Note not found');
    }

    if (note.studentId !== userId) {
      throw new ForbiddenException('You can only delete your own notes');
    }

    return this.prisma.lessonNote.delete({
      where: { id: noteId },
    });
  }
}
