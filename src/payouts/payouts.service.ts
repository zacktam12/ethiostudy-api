import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePayoutDto } from './dto/create-payout.dto';
import { UpdatePayoutDto } from './dto/update-payout.dto';
import { PayoutStatus } from '../../generated/prisma/client';

@Injectable()
export class PayoutsService {
  constructor(private prisma: PrismaService) {}

  async requestPayout(userId: string, createPayoutDto: CreatePayoutDto) {
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher profile not found');
    }

    if (teacher.availableBalance < createPayoutDto.amount) {
      throw new BadRequestException('Insufficient balance');
    }

    return await this.prisma.$transaction(async (tx) => {
      // 1. Double check balance to be absolutely safe
      const currentTeacher = await tx.teacherProfile.findUnique({
        where: { id: teacher.id },
      });

      if (
        !currentTeacher ||
        currentTeacher.availableBalance < createPayoutDto.amount
      ) {
        throw new BadRequestException('Insufficient balance');
      }

      // 2. Create the Payout Request
      const request = await tx.payoutRequest.create({
        data: {
          teacherId: teacher.id,
          amount: createPayoutDto.amount,
          bankName: createPayoutDto.bankName,
          accountName: createPayoutDto.accountName,
          accountNumber: createPayoutDto.accountNumber,
        },
      });

      // 3. Deduct from available balance (Escrow)
      await tx.teacherProfile.update({
        where: { id: teacher.id },
        data: { availableBalance: { decrement: createPayoutDto.amount } },
      });

      return request;
    });
  }

  async getMyPayouts(userId: string) {
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher profile not found');
    }

    return this.prisma.payoutRequest.findMany({
      where: { teacherId: teacher.id },
      orderBy: { requestedAt: 'desc' },
    });
  }

  async getMyWallet(userId: string) {
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
      select: {
        totalEarnings: true,
        availableBalance: true,
        savedBankName: true,
        savedAccountName: true,
        savedAccountNumber: true,
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher profile not found');
    }

    return teacher;
  }

  async getAllPayouts() {
    return this.prisma.payoutRequest.findMany({
      include: {
        teacher: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
      orderBy: { requestedAt: 'desc' },
    });
  }

  async updatePayoutStatus(id: string, updatePayoutDto: UpdatePayoutDto) {
    const payout = await this.prisma.payoutRequest.findUnique({
      where: { id },
    });

    if (!payout) {
      throw new NotFoundException('Payout request not found');
    }

    if (
      payout.status !== PayoutStatus.PENDING &&
      payout.status !== PayoutStatus.APPROVED
    ) {
      throw new BadRequestException(
        `Cannot update payout from ${payout.status} status`,
      );
    }

    return await this.prisma.$transaction(async (tx) => {
      const dataToUpdate: any = {
        status: updatePayoutDto.status,
        adminNotes: updatePayoutDto.adminNotes,
        transactionRef: updatePayoutDto.transactionRef,
      };

      if (
        updatePayoutDto.status === PayoutStatus.PAID ||
        updatePayoutDto.status === PayoutStatus.REJECTED
      ) {
        dataToUpdate.processedAt = new Date();
      }

      const updatedRequest = await tx.payoutRequest.update({
        where: { id },
        data: dataToUpdate,
      });

      // If rejected, refund the wallet
      if (updatePayoutDto.status === PayoutStatus.REJECTED) {
        await tx.teacherProfile.update({
          where: { id: payout.teacherId },
          data: { availableBalance: { increment: payout.amount } },
        });
      }

      return updatedRequest;
    });
  }
}
