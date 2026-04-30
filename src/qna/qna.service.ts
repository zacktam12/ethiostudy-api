import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FileService } from '../file/file.service';

@Injectable()
export class QnaService {
  constructor(private prisma: PrismaService, private readonly fileService: FileService) {}

  async createQuestion(lessonId: string, data: any, authorId: string) {
    const question = await this.prisma.lessonQuestion.create({
      data: {
        ...data,
        lessonId,
        authorId,
      },
      include: {
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            avatarUrl: true,
          },
        },
      },
    });
    return this.resolveQuestionAuthor(question);
  }

  async getQuestions(lessonId: string, query: any) {
    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 20;
    const skip = (page - 1) * limit;
    // 1. DYNAMICALLY DETECT THE REQUESTED SCOPE
    let whereClause: any = { lessonId }; // Default to 'lesson' scope
    if (query.scope === 'section' && query.sectionId) {
      whereClause = { sectionId: query.sectionId }; // Broaden query to the entire section
    } else if (query.scope === 'course' && query.courseId) {
      whereClause = { courseId: query.courseId }; // Broaden query to the entire course
    }
    // 2. DYNAMICALLY SORT THE QUESTIONS (Optional Extension)
    let orderByClause: any = { createdAt: 'desc' }; // default: 'recent'
    if (query.sortBy === 'popular') {
      orderByClause = { upvotes: 'desc' };
    }
    const questions = await this.prisma.lessonQuestion.findMany({
      where: whereClause,
      orderBy: orderByClause,
      skip,
      take: limit,
      include: {
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            avatarUrl: true,
          },
        },
        answers: {
          where: { parentAnswerId: null },
          include: {
            author: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                role: true,
                avatarUrl: true,
              },
            },
            replies: {
              include: {
                author: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    const total = await this.prisma.lessonQuestion.count({
      where: whereClause,
    });
    return { page, limit, total, questions: questions.map((q) => this.resolveQuestionAuthor(q)) };
  }

  async toggleQuestionUpvote(questionId: string, userId: string) {
    const question = await this.prisma.lessonQuestion.findUnique({
      where: { id: questionId },
    });
    if (!question) throw new NotFoundException('Question not found');

    const hasVoted = question.voters.includes(userId);
    const updatedVoters = hasVoted
      ? question.voters.filter((v) => v !== userId)
      : [...question.voters, userId];

    return this.prisma.lessonQuestion.update({
      where: { id: questionId },
      data: {
        voters: updatedVoters,
        upvotes: updatedVoters.length,
      },
    });
  }

  async createAnswer(questionId: string, data: any, authorId: string) {
    const answer = await this.prisma.lessonAnswer.create({
      data: {
        ...data,
        questionId,
        authorId,
      },
      include: {
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            role: true,
            avatarUrl: true,
          },
        },
      },
    });
    return this.resolveAnswerAuthor(answer);
  }

  async toggleAnswerUpvote(answerId: string, userId: string) {
    const answer = await this.prisma.lessonAnswer.findUnique({
      where: { id: answerId },
    });
    if (!answer) throw new NotFoundException('Answer not found');

    const hasVoted = answer.voters.includes(userId);
    const updatedVoters = hasVoted
      ? answer.voters.filter((v) => v !== userId)
      : [...answer.voters, userId];

    return this.prisma.lessonAnswer.update({
      where: { id: answerId },
      data: {
        voters: updatedVoters,
        upvotes: updatedVoters.length,
      },
    });
  }

  private resolveQuestionAuthor(question: any) {
    if (question.author) {
      question.author.avatarUrl = this.fileService.resolveUrl(question.author.avatarUrl);
    }
    if (question.answers) {
      question.answers = question.answers.map((a: any) => this.resolveAnswerAuthor(a));
    }
    return question;
  }

  private resolveAnswerAuthor(answer: any) {
    if (answer.author) {
      answer.author.avatarUrl = this.fileService.resolveUrl(answer.author.avatarUrl);
    }
    if (answer.replies) {
      answer.replies = answer.replies.map((r: any) => this.resolveAnswerAuthor(r));
    }
    return answer;
  }
}
