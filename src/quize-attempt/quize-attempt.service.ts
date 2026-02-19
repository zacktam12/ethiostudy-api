import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QuizAttemptStatus } from 'generated/prisma/enums';

@Injectable()
export class QuizAttemptService {
  constructor(private readonly prisma: PrismaService) {}

  async startQuizAttempt(quizId: string, studentId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: {
            course: true,
          },
        },
        questions: {
          include: {
            choices: true,
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!quiz) throw new NotFoundException('Quiz not found');

    const courseId = quiz.section.course.id;

    // Check enrollment using composite unique
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId,
          courseId,
        },
      },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    //  Create attempt
    const attempt = await this.prisma.quizAttempt.create({
      data: {
        studentId,
        quizId,
        status: QuizAttemptStatus.IN_PROGRESS,
        totalQuestions: quiz.questions.length,
        score: 0,
        correctAnswers: 0,
        percentage: 0,
      },
    });

    //  Remove correct answers before returning
    const safeQuestions = quiz.questions.map((q) => ({
      id: q.id,
      question: q.question,
      questionType: q.type,
      choices: q.choices.map((c) => ({
        id: c.id,
        text: c.text,
      })),
    }));

    return {
      success: true,
      message: 'Quiz attempt started',
      data: {
        attemptId: attempt.id,
        quizId: quiz.id,
        questions: safeQuestions,
        startedAt: attempt.createdAt,
      },
    };
  }
}
