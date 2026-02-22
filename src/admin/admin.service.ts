import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { VerificationStatus } from 'generated/prisma/client';


@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getPendingVerifications(query: PendingVerificationsQueryDto) {
    const { page = 1, limit = 20, sortBy, order, search } = query;

    const skip = (page - 1) * limit;

    const whereClause: any = {
      status: VerificationStatus.PENDING,
    };

    if (search) {
      whereClause.teacher = {
        user: {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        },
      };
    }

    const [verifications, total] = await this.prisma.$transaction([
      this.prisma.teacherVerification.findMany({
        where: whereClause,
        include: {
          teacher: {
            include: {
              user: true,
            },
          },
        },
        orderBy: {
          [sortBy || 'createdAt']: order || 'desc',
        },
        skip,
        take: limit,
      }),
      this.prisma.teacherVerification.count({
        where: whereClause,
      }),
    ]);

    return {
      verifications: verifications.map((v) => ({
        id: v.id,
        teacherId: v.teacherId,
        documentType: v.documentType,
        documentUrl: v.documentUrl,
        status: v.status,
        submittedAt: v.createdAt,
        teacher: {
          name: `${v.teacher.user.firstName} ${v.teacher.user.lastName}`,
          email: v.teacher.user.email,
          headline: v.teacher.headline,
        },
      })),
      pagination: {
        total,
        page,
        limit,
      },
    };
  }
}