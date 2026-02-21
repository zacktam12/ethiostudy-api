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
import { CreateQuestionDto } from './dto/create-question.dto';
import { QuizQuestionResultDto, QuizResultsDto } from './dto/quiz-result.dto';

@Injectable()
export class QuizService {
  constructor(private readonly prisma: PrismaService) {}

  async createQuiz(
    dto: CreateQuizDto,
    file: Express.Multer.File,
    userId: string,
  
  ) {
    const { sectionId, title, description, timeLimit, passScore, mode } = dto;
    const isPreview = dto.isPreview;
    console.log(isPreview);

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
      throw new BadRequestException(
        'Quiz must contain at least one question',
      );
    }

    this.validateQuestions(questions);


      if (isPreview) {
        return {
          preview: true,
          sectionId,
          title,
          description,
          timeLimit,
          passScore,
          questionCount: questions.length,
          questions: questions.map((q, index) => ({
            order: index + 1,
            question: q.question,
            type: q.type,
            explanation: q.explanation,
            choices: q.choices.map((c, i) => ({
              order: i + 1,
              text: c.text,
              isCorrect: c.isCorrect,
            })),
          })),
        };
      }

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
        currentQuestion.explanation = line.replace(
          /^Explanation:\s*/i,
          '',
        );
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


    async getQuizResults(attemptId: string, userId: string): Promise<QuizResultsDto> {
    // Fetch attempt with answers and questions
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        student: true,
        answers: {
          include: {
            question: {
              include: { choices: true }
            },
            selectedChoice: true
          }
        },
        quiz: true
      }
    });

    if (!attempt) throw new NotFoundException('Quiz attempt not found');
    if (attempt.studentId !== userId) throw new ForbiddenException('You do not own this attempt');

    const questions: QuizQuestionResultDto[] = attempt.answers.map((ans) => {
      const correctChoice = ans.question.choices.find(c => c.isCorrect);
      return {
        question: ans.question.question,
        userAnswer: ans.selectedChoice?.text,
        correctAnswer: correctChoice?.text,
        isCorrect: ans.isCorrect,
      };
    });

    const completedAt = attempt.completedAt;
    const timeTaken = completedAt ? (completedAt.getTime() - attempt.createdAt.getTime()) / 1000 : null;
    const passed = attempt.quiz.passScore <= attempt.score;

    return {
      attemptId: attempt.id,
      score: attempt.score,
      passed,
      timeTaken: timeTaken || undefined,
      questions,
      completedAt: attempt.completedAt ?? undefined
    };
  }
}
