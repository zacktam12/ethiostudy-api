import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateQuizDto, QuizMode } from './dto/create-quiz.dto';
import { QuestionType } from 'generated/prisma/enums';
import * as mammoth from 'mammoth';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require('pdf-parse');
import { CreateQuestionDto } from './dto/create-question.dto';
import { QuizQuestionResultDto, QuizResultsDto } from './dto/quiz-result.dto';
import { AiService } from '../ai/ai.service';
import { GenerateQuizDto } from './dto/generate-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';

@Injectable()
export class QuizService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
  ) {}

  async generateQuiz(
    dto: GenerateQuizDto,
    userId: string,
    file?: Express.Multer.File,
  ) {
    const {
      sectionId,
      numQuestions,
      difficulty,
      questionType,
      timeLimit,
      passScore,
      type,
    } = dto;

    // 1. Fetch section and verify ownership
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        course: true,
        lessons: true,
      },
    });

    if (!section) throw new NotFoundException('Section not found');

    const course = section.course;

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacherProfile || teacherProfile.id !== course.teacherId) {
      throw new ForbiddenException(
        'You are not allowed to generate quiz for this course',
      );
    }

    // Prevent duplicate quiz per section
    const existingQuiz = await this.prisma.quiz.findUnique({
      where: { sectionId: section.id },
    });

    if (existingQuiz) {
      // If a quiz already exists, we will delete it and its questions/choices
      // to allow the teacher to override it with the newly generated one.
      
      // First delete student answers for all questions in this quiz
      await this.prisma.studentAnswer.deleteMany({
        where: { question: { quizId: existingQuiz.id } },
      });
      
      await this.prisma.choice.deleteMany({
        where: { question: { quizId: existingQuiz.id } },
      });
      await this.prisma.question.deleteMany({
        where: { quizId: existingQuiz.id },
      });
      
      // Delete quiz attempts
      await this.prisma.quizAttempt.deleteMany({
        where: { quizId: existingQuiz.id },
      });
      
      await this.prisma.quiz.delete({
        where: { id: existingQuiz.id },
      });
    }

    // 2. Extract content (either from file or from section lessons)
    let sectionContent = '';

    if (file && file.size > 0) {
      if (
        file.mimetype ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        sectionContent = result.value;
      } else if (file.mimetype === 'application/pdf') {
        const pdf = new PDFParse({ data: file.buffer });
        const result = await pdf.getText();
        sectionContent = result.text;
      } else if (file.mimetype === 'text/plain') {
        sectionContent = file.buffer.toString('utf-8');
      } else {
        throw new BadRequestException(
          'Unsupported file type. Please upload a DOCX, PDF, or TXT file.',
        );
      }
    } else {
      sectionContent = section.lessons
        .map((lesson) => lesson.article || lesson.description || lesson.title)
        .join('\n\n');
    }

    if (!sectionContent || sectionContent.trim().length < 50) {
      throw new BadRequestException(
        'Content is too short to generate a quiz. Please provide more content or upload a valid file.',
      );
    }

    // Truncate content to prevent exceeding AI token limits (approx 30,000 chars)
    if (sectionContent.length > 30000) {
      sectionContent = sectionContent.substring(0, 30000);
    }

    // 3. Call AI service with retry mechanism
    let generatedQuestions: CreateQuestionDto[] = [];
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      try {
        generatedQuestions = await this.aiService.generateQuiz(
          sectionContent,
          numQuestions,
          difficulty,
          questionType,
        );

        if (!generatedQuestions || generatedQuestions.length === 0) {
          throw new Error('AI returned empty questions array');
        }

        // Validate generated questions
        this.validateQuestions(generatedQuestions);

        // If we reach here, generation and validation succeeded
        break;
      } catch (error) {
        attempts++;
        console.warn(
          `AI Quiz Generation attempt ${attempts} failed:`,
          (error as Error).message,
        );

        if (attempts >= maxAttempts) {
          throw new BadRequestException(
            'Failed to generate a valid quiz from AI after multiple attempts. Please try again.',
          );
        }
      }
    }

    // 4. Create quiz in database
    const quiz = await this.prisma.$transaction(async (tx) => {
      const createdQuiz = await tx.quiz.create({
        data: {
          sectionId: section.id,
          title: `Quiz for ${section.title}`,
          description: `AI generated quiz for section: ${section.title}`,
          type: type ?? 'SECTION_QUIZ',
          timeLimit: timeLimit ?? numQuestions * 2, // Default to 2 minutes per question
          passScore: passScore ?? 70, // Default to 70%
        },
      });

      for (let i = 0; i < generatedQuestions.length; i++) {
        const q = generatedQuestions[i];

        const createdQuestion = await tx.question.create({
          data: {
            quizId: createdQuiz.id,
            question: q.question,
            type: q.type,
            explanation: q.explanation,
            order: i + 1,
          },
        });

        for (let j = 0; j < q.choices.length; j++) {
          await tx.choice.create({
            data: {
              questionId: createdQuestion.id,
              text: q.choices[j].text,
              isCorrect: q.choices[j].isCorrect,
              order: j + 1,
            },
          });
        }
      }

      return createdQuiz;
    });

    // 5. Return generated quiz
    return {
      quizId: quiz.id,
      questions: generatedQuestions,
    };
  }

  async createQuiz(
    dto: CreateQuizDto,
    file: Express.Multer.File,
    userId: string,
  ) {
    const { sectionId, title, description, timeLimit, passScore, mode, type } =
      dto;

    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
      include: { course: true },
    });

    if (!section) throw new NotFoundException('Section not found');

    const course = section.course;

    // Check teacher ownership
    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacherProfile || teacherProfile.id !== course.teacherId) {
      throw new ForbiddenException(
        'You are not allowed to create quiz for this course',
      );
    }

    let questions: CreateQuestionDto[] | undefined = dto.questions;

    // BULK MODE
    if (mode === QuizMode.BULK) {
      if (!file)
        throw new BadRequestException('File is required for bulk upload');

      questions = await this.parseBulkFile(file);
    }

    if (!questions || questions.length === 0) {
      throw new BadRequestException('Quiz must contain at least one question');
    }

    this.validateQuestions(questions);
    // Prevent duplicate quiz per section (if rule is 1 quiz per section)

    // Prevent duplicate quiz per section (if rule is 1 quiz per section)
    const existingQuiz = await this.prisma.quiz.findUnique({
      where: { sectionId },
    });

    if (existingQuiz)
      throw new BadRequestException('This section already has a quiz');

    // TRANSACTION
    const quiz = await this.prisma.$transaction(async (tx) => {
      const createdQuiz = await tx.quiz.create({
        data: {
          sectionId,
          title,
          description,
          type: type ?? 'SECTION_QUIZ',
          timeLimit,
          passScore,
        },
      });

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];

        const createdQuestion = await tx.question.create({
          data: {
            quizId: createdQuiz.id,
            question: q.question,
            type: q.type,
            explanation: q.explanation,
            order: i + 1,
          },
        });

        for (let j = 0; j < q.choices.length; j++) {
          await tx.choice.create({
            data: {
              questionId: createdQuestion.id,
              text: q.choices[j].text,
              isCorrect: q.choices[j].isCorrect,
              order: j + 1,
            },
          });
        }
      }

      return createdQuiz;
    });

    return {
      id: quiz.id,
      sectionId: quiz.sectionId,
      title: quiz.title,
      questionCount: questions.length,
      createdAt: quiz.createdAt,
      questions: questions.map((q, index) => ({
        question: q.question,
        type: q.type,
        explanation: q.explanation,
        choices: q.choices.map((c) => ({
          text: c.text,
          isCorrect: c.isCorrect,
        })),
      })),
    };
  }

  //  QUESTION VALIDATION
  private validateQuestions(questions: CreateQuestionDto[]) {
    questions.forEach((q, index) => {
      if (!q.choices || q.choices.length === 0) {
        throw new BadRequestException(
          `Question ${index + 1} must have choices`,
        );
      }

      const hasCorrect = q.choices.some((c) => c.isCorrect);
      if (!hasCorrect)
        throw new BadRequestException(
          `Question ${index + 1} must have at least one correct answer`,
        );

      if (q.type === QuestionType.TRUE_FALSE && q.choices.length !== 2) {
        throw new BadRequestException(
          `TRUE_FALSE question ${index + 1} must have exactly 2 choices`,
        );
      }
    });
  }

  // DOCX-ONLY BULK FILE PARSER
  async parseBulkFile(file: Express.Multer.File): Promise<CreateQuestionDto[]> {
    if (
      file.mimetype !==
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      throw new BadRequestException(
        'Only DOCX files are supported for bulk upload',
      );
    }

    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = result.value;

    return this.extractQuestionsFromText(text);
  }

  // TEXT → QUESTIONS EXTRACTOR
  private extractQuestionsFromText(text: string): CreateQuestionDto[] {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const questions: CreateQuestionDto[] = [];
    let currentQuestion: CreateQuestionDto | null = null;

    for (const line of lines) {
      // Question detection
      if (/^\d+\./.test(line)) {
        if (currentQuestion) questions.push(currentQuestion);

        currentQuestion = {
          question: line.replace(/^\d+\.\s*/, ''),
          type: QuestionType.MULTIPLE_CHOICE,
          explanation: undefined,
          choices: [],
        };
      }

      // Choice detection
      else if (/^[A-Z]\./.test(line) && currentQuestion) {
        const isCorrect = line.includes('*');
        const cleanText = line
          .replace(/^[A-Z]\.\s*/, '')
          .replace('*', '')
          .trim();

        currentQuestion.choices.push({
          text: cleanText,
          isCorrect,
        });
      }

      // Explanation detection
      else if (/^Explanation:/i.test(line) && currentQuestion) {
        currentQuestion.explanation = line.replace(/^Explanation:\s*/i, '');
      }
    }

    if (currentQuestion) questions.push(currentQuestion);

    // Auto-detect TRUE_FALSE
    questions.forEach((q) => {
      if (
        q.choices.length === 2 &&
        q.choices.some((c) => c.text.toLowerCase() === 'true') &&
        q.choices.some((c) => c.text.toLowerCase() === 'false')
      ) {
        q.type = QuestionType.TRUE_FALSE;
      }
    });

    if (questions.length === 0) {
      throw new BadRequestException(
        'No valid questions found in file. Check formatting.',
      );
    }

    return questions;
  }

  async getQuizResults(
    attemptId: string,
    userId: string,
  ): Promise<QuizResultsDto> {
    // Fetch attempt with answers and questions
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        student: true,
        answers: {
          include: {
            question: {
              include: { choices: true },
            },
            selectedChoice: true,
          },
        },
        quiz: true,
      },
    });

    if (!attempt) throw new NotFoundException('Quiz attempt not found');
    if (attempt.studentId !== userId)
      throw new ForbiddenException('You do not own this attempt');

    const questions: QuizQuestionResultDto[] = attempt.answers.map((ans) => {
      const correctChoice = ans.question.choices.find((c) => c.isCorrect);
      return {
        question: ans.question.question,
        userAnswer: ans.selectedChoice?.text,
        correctAnswer: correctChoice?.text,
        isCorrect: ans.isCorrect,
      };
    });

    const completedAt = attempt.completedAt;
    const timeTaken = completedAt
      ? (completedAt.getTime() - attempt.createdAt.getTime()) / 1000
      : null;
    const passed = attempt.quiz.passScore <= attempt.score;

    return {
      attemptId: attempt.id,
      score: attempt.score,
      passed,
      timeTaken: timeTaken || undefined,
      questions,
      completedAt: attempt.completedAt ?? undefined,
    };
  }

  async publishQuiz(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: { course: true },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (
      !teacherProfile ||
      teacherProfile.id !== quiz.section.course.teacherId
    ) {
      throw new ForbiddenException('You are not allowed to publish this quiz');
    }

    if (quiz.isPublished) {
      throw new BadRequestException('Quiz is already published');
    }

    const updatedQuiz = await this.prisma.quiz.update({
      where: { id: quizId },
      data: { isPublished: true },
    });

    return updatedQuiz;
  }

  async updateQuiz(quizId: string, dto: UpdateQuizDto, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: { course: true },
        },
      },
    });

    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (
      !teacherProfile ||
      teacherProfile.id !== quiz.section.course.teacherId
    ) {
      throw new ForbiddenException('You are not allowed to update this quiz');
    }

    if (dto.questions && dto.questions.length > 0) {
      this.validateQuestions(dto.questions);
    }

    return this.prisma.$transaction(async (tx) => {
      // Update basic quiz details
      const updatedQuiz = await tx.quiz.update({
        where: { id: quizId },
        data: {
          title: dto.title,
          description: dto.description,
          timeLimit: dto.timeLimit,
          passScore: dto.passScore,
          type: dto.type,
          isPublished: dto.isPublished,
        },
      });

      // If questions are provided, replace all existing questions
      if (dto.questions && dto.questions.length > 0) {
        // Delete existing questions (choices will be deleted via cascade if configured,
        // otherwise we delete choices first)
        await tx.choice.deleteMany({
          where: { question: { quizId } },
        });
        await tx.question.deleteMany({
          where: { quizId },
        });

        // Create new questions
        for (let i = 0; i < dto.questions.length; i++) {
          const q = dto.questions[i];

          const createdQuestion = await tx.question.create({
            data: {
              quizId: updatedQuiz.id,
              question: q.question,
              type: q.type,
              explanation: q.explanation,
              order: i + 1,
            },
          });

          for (let j = 0; j < q.choices.length; j++) {
            await tx.choice.create({
              data: {
                questionId: createdQuestion.id,
                text: q.choices[j].text,
                isCorrect: q.choices[j].isCorrect,
                order: j + 1,
              },
            });
          }
        }
      }

      return updatedQuiz;
    });
  }

  async getQuiz(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: { course: true },
        },
        questions: {
          orderBy: { order: 'asc' },
          include: {
            choices: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    if (!quiz) throw new NotFoundException('Quiz not found');

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (
      !teacherProfile ||
      teacherProfile.id !== quiz.section.course.teacherId
    ) {
      throw new ForbiddenException('You cannot access this quiz');
    }

    return quiz;
  }

  async addQuestionsToQuiz(
    quizId: string,
    questions: CreateQuestionDto[],
    userId: string,
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: { course: true },
        },
        questions: true,
      },
    });

    if (!quiz) throw new NotFoundException('Quiz not found');

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (
      !teacherProfile ||
      teacherProfile.id !== quiz.section.course.teacherId
    ) {
      throw new ForbiddenException('You cannot modify this quiz');
    }

    if (!questions || questions.length === 0) {
      throw new BadRequestException('No questions provided');
    }

    this.validateQuestions(questions);

    const lastOrder = quiz.questions.length;

    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];

        const createdQuestion = await tx.question.create({
          data: {
            quizId,
            question: q.question,
            type: q.type,
            explanation: q.explanation,
            order: lastOrder + i + 1,
          },
        });

        for (let j = 0; j < q.choices.length; j++) {
          await tx.choice.create({
            data: {
              questionId: createdQuestion.id,
              text: q.choices[j].text,
              isCorrect: q.choices[j].isCorrect,
              order: j + 1,
            },
          });
        }
      }
    });

    return this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          include: {
            choices: {
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });
  }

  async deleteQuiz(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        section: {
          include: { course: true },
        },
      },
    });

    if (!quiz) throw new NotFoundException('Quiz not found');

    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (
      !teacherProfile ||
      teacherProfile.id !== quiz.section.course.teacherId
    ) {
      throw new ForbiddenException('You cannot delete this quiz');
    }

    await this.prisma.$transaction(async (tx) => {
      // Delete student answers first
      await tx.studentAnswer.deleteMany({
        where: { question: { quizId } },
      });

      // Delete quiz attempts
      await tx.quizAttempt.deleteMany({
        where: { quizId },
      });

      await tx.choice.deleteMany({
        where: { question: { quizId } },
      });

      await tx.question.deleteMany({
        where: { quizId },
      });

      await tx.quiz.delete({
        where: { id: quizId },
      });
    });

    return { message: 'Quiz deleted successfully' };
  }
}
