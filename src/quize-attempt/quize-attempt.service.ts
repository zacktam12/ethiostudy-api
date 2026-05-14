import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProgressService } from '../progress/progress.service';
import { QuizAttemptStatus } from 'generated/prisma/enums';
import { SubmitQuizDto } from './dto/quiz-attempt.dto';

@Injectable()
export class QuizAttemptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly progressService: ProgressService,
  ) {}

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

  async submitQuizAnswers(
    attemptId: string,
    dto: SubmitQuizDto,
    studentId: string,
  ) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            questions: {
              include: {
                choices: true,
              },
            },
            section: {
              include: { course: true },
            },
          },
        },
      },
    });

    if (!attempt) throw new NotFoundException('Attempt not found');

    if (attempt.studentId !== studentId) {
      throw new ForbiddenException('Not your attempt');
    }

    if (attempt.status !== QuizAttemptStatus.IN_PROGRESS) {
      throw new BadRequestException('Attempt already completed');
    }

    const questions = attempt.quiz.questions;

    let correctAnswers = 0;

    // ✅ Validate all questions answered
    if (dto.answers.length !== questions.length) {
      throw new BadRequestException(
        'You must answer all questions before submitting',
      );
    }

    for (const answer of dto.answers) {
      const question = questions.find((q) => q.id === answer.questionId);

      if (!question) {
        throw new BadRequestException(
          `Invalid question ID: ${answer.questionId}`,
        );
      }

      const selectedChoice = question.choices.find(
        (c) => c.id === answer.selectedChoiceId,
      );

      if (!selectedChoice) {
        throw new BadRequestException(
          `Invalid choice for question ${question.id}`,
        );
      }

      // ✅ Save answer
      await this.prisma.studentAnswer.create({
        data: {
          attemptId,
          questionId: question.id,
          selectedChoiceId: selectedChoice.id,
          isCorrect: selectedChoice.isCorrect,
        },
      });

      if (selectedChoice.isCorrect) correctAnswers++;
    }

    const totalQuestions = questions.length;
    const score = (correctAnswers / totalQuestions) * 100;
    const passed = score >= attempt.quiz.passScore;

    const updatedAttempt = await this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        status: QuizAttemptStatus.COMPLETED,
        score,
        correctAnswers,
        percentage: score,
        completedAt: new Date(),
      },
    });

    let progressStats: any = null;

    // Get enrollment id correctly since we passed studentId & courseId before
    const courseId = attempt.quiz.section.course.id;
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: { studentId, courseId },
      },
    });

    // ✅ Update progress using the unified service
    if (enrollment) {
      progressStats = await this.progressService.calculateCourseProgress(
        studentId,
        courseId,
        enrollment.id,
      );
    }

    const newProgress =
      progressStats &&
      typeof progressStats === 'object' &&
      'progress' in progressStats
        ? (progressStats as { progress: number }).progress
        : undefined;

    return {
      success: true,
      message: 'Quiz submitted successfully',
      data: {
        attemptId: updatedAttempt.id,
        score,
        passingScore: attempt.quiz.passScore,
        passed,
        totalQuestions,
        correctAnswers,
        completedAt: updatedAttempt.completedAt,
        progressUpdated: !!enrollment,
        newProgress,
      },
    };
  }

  async getQuizAttempts(quizId: string, studentId: string) {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        quizId,
        studentId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        quiz: {
          select: {
            passScore: true,
          },
        },
      },
    });

    return {
      success: true,
      data: attempts.map((attempt) => ({
        id: attempt.id,
        score: attempt.score,
        percentage: attempt.percentage,
        status: attempt.status,
        passed: attempt.score >= attempt.quiz.passScore,
        createdAt: attempt.createdAt,
        completedAt: attempt.completedAt,
        totalQuestions: attempt.totalQuestions,
        correctAnswers: attempt.correctAnswers,
      })),
    };
  }

  async getAttemptDetails(attemptId: string, studentId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            questions: {
              include: {
                choices: true,
              },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Quiz attempt not found');
    }

    if (attempt.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to view this attempt');
    }

    const { quiz, answers, ...attemptInfo } = attempt;

    const questionsWithUserAnswers = quiz.questions.map((question) => {
      const userAnswer = answers.find((ans) => ans.questionId === question.id);

      return {
        id: question.id,
        question: question.question,
        questionType: question.type,
        explanation: question.explanation,
        choices: question.choices,
        userAnswer: userAnswer
          ? {
              selectedChoiceId: userAnswer.selectedChoiceId,
              isCorrect: userAnswer.isCorrect,
            }
          : null,
      };
    });

    return {
      success: true,
      data: {
        ...attemptInfo,
        passed: attempt.score >= quiz.passScore,
        passScore: quiz.passScore,
        questions: questionsWithUserAnswers,
      },
    };
  }
}
