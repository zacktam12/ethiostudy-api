import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class QnaService {
  constructor(private prisma: PrismaService) {}

  async createQuestion(lessonId: string, data: any, authorId: string) {
    return this.prisma.lessonQuestion.create({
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
  }

  async getQuestions(lessonId: string, query: any) {
    const page = parseInt(query.page) || 1;
    const limit = parseInt(query.limit) || 20;
    const skip = (page - 1) * limit;

    const questions = await this.prisma.lessonQuestion.findMany({
      where: { lessonId },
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
      where: { lessonId },
    });

    return { page, limit, total, questions };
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
    return this.prisma.lessonAnswer.create({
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
}
