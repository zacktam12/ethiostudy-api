import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { UserRole, VerificationStatus } from 'generated/prisma/client';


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


   async approveTeacher(
    verificationId: string,
    notes: string,
    adminId: string,
  ) {
    const verification = await this.prisma.teacherVerification.findUnique({
      where: { id: verificationId },
      include: {
        teacher: {
          include: { user: true },
        },
      },
    });

    if (!verification) {
      throw new NotFoundException('Verification not found');
    }

    if (verification.status !== VerificationStatus.PENDING) {
      throw new BadRequestException('Verification already processed');
    }

    // Transaction
    const result = await this.prisma.$transaction(async (tx) => {
      const updatedVerification = await tx.teacherVerification.update({
        where: { id: verificationId },
        data: {
          status: VerificationStatus.APPROVED,
          adminNotes: notes,
          reviewedAt: new Date(),
          reviewedBy: adminId,
        },
      });

      // Update TeacherProfile status
      await tx.teacherProfile.update({
        where: { id: verification.teacherId },
        data: {
          status: VerificationStatus.APPROVED,
        },
      });

      // VERY IMPORTANT: Update User role
      await tx.user.update({
        where: { id: verification.teacher.userId },
        data: {
          role: UserRole.TEACHER, 
        },
      });

  // Create Notification
      await tx.notification.create({
        data: {
          userId: verification.teacher.userId,
          title: 'Verification Approved',
          message: 'Your teacher account has been approved.',
          type: 'VERIFICATION',
        },
      });

  return updatedVerification;
});

    // 📧 TODO: Send email here (EmailService)

    // 📝 Log action
    console.log(
      `Admin ${adminId} APPROVED teacher verification ${verificationId}`,
    );

    return {
      verificationId: result.id,
      teacherId: verification.teacherId,
      status: result.status,
      approvedBy: adminId,
      approvedAt: result.reviewedAt,
    };
  }

  async rejectTeacher(
    verificationId: string,
    notes: string,
    adminId: string,
  ) {
    const verification = await this.prisma.teacherVerification.findUnique({
      where: { id: verificationId },
      include: {
        teacher: {
          include: { user: true },
        },
      },
    });

    if (!verification) {
      throw new NotFoundException('Verification not found');
    }

    if (verification.status !== VerificationStatus.PENDING) {
      throw new BadRequestException('Verification already processed');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedVerification = await tx.teacherVerification.update({
        where: { id: verificationId },
        data: {
          status: VerificationStatus.REJECTED,
          adminNotes: notes,
          reviewedAt: new Date(),
          reviewedBy: adminId,
        },
      });

      await tx.teacherProfile.update({
        where: { id: verification.teacherId },
        data: {
          status: VerificationStatus.REJECTED,
        },
      });

      await tx.notification.create({
        data: {
          userId: verification.teacher.userId,
          title: 'Verification Rejected',
          message: 'Your teacher verification was rejected.',
          type: 'VERIFICATION',
        },
      });

      return updatedVerification;
    });

    // TODO: Send rejection email

    console.log(
      `Admin ${adminId} REJECTED teacher verification ${verificationId}`,
    );

    return {
      verificationId: result.id,
      teacherId: verification.teacherId,
      status: result.status,
      rejectedBy: adminId,
      rejectedAt: result.reviewedAt,
    };
  }
}