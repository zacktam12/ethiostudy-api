import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ChapaService, InitializeOptions } from 'chapa-nestjs';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '../../generated/prisma/client';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import { PaymentStatus } from '../../generated/prisma/enums';
// import { ConfigService } from '@nestjs/config';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly chapaService: ChapaService,
    private readonly prisma: PrismaService,
    // private readonly configService: ConfigService,
  ) {}

  async initializePayment(user: User, dto: InitializePaymentDto) {
    const { courseId } = dto;

    // 1. Validate Course
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { teacher: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.status !== 'PUBLISHED') {
      throw new BadRequestException('Course is not available for purchase');
    }

    // Check if free
    if (course.price === 0) {
      throw new BadRequestException(
        'This course is free, please enroll directly',
      );
    }

    // 2. Check if already enrolled
    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: courseId,
        },
      },
    });

    if (existingEnrollment) {
      throw new ConflictException('You are already enrolled in this course');
    }

    // 3. Create Transaction Reference
    const tx_ref = await this.chapaService.generateTransactionReference();

    // 4. Create Pending Payment & Enrollment Record
    // We create an enrollment with 'pending_payment' status first,
    // then link the payment to it. Access is only granted (status='active')
    // after successful payment verification.
    const payment = await this.prisma.$transaction(async (prisma) => {
      // Create Enrollment first (as pending)
      const enrollment = await prisma.enrollment.create({
        data: {
          studentId: user.id,
          courseId: courseId,
          status: 'pending_payment',
          progress: 0,
        },
      });

      const amount = course.discountPrice ?? course.price;
      const commissionRate = 15.0; // Retrieve from config or constant
      const platformFee = (amount * commissionRate) / 100;
      const teacherEarning = amount - platformFee;

      // Create Payment
      return await prisma.payment.create({
        data: {
          enrollmentId: enrollment.id,
          amount: amount,
          commissionRate: commissionRate,
          platformFee: platformFee,
          teacherEarning: teacherEarning,
          chapaTxRef: tx_ref,
          status: PaymentStatus.PENDING,
          currency: 'ETB',
          teacherProfileId: course.teacherId,
        },
      });
    });

    // 5. Initialize Chapa Payment
    const initializeOptions: InitializeOptions = {
      first_name: user.firstName,
      last_name: user.lastName,
      email: user.email,
      currency: 'ETB',
      amount: payment.amount.toString(),
      tx_ref: tx_ref,
      callback_url:
        'https://api.ethiostudy.com/api/v1/payments/verify/' + tx_ref, // Webhook url
      return_url: 'https://ethiostudy.com/payment/success?tx_ref=' + tx_ref, // Frontend redirect
      customization: {
        title: `Payment for ${course.title}`,
        description: `Course enrollment fee`,
      },
    };

    const response = await this.chapaService.initialize(initializeOptions);

    return {
      checkout_url: response.data.checkout_url,
      tx_ref: tx_ref,
    };
  }

  async verifyPayment(tx_ref: string) {
    // Check if payment exists
    const payment = await this.prisma.payment.findUnique({
      where: { chapaTxRef: tx_ref },
      include: { enrollment: true },
    });

    if (!payment) {
      throw new NotFoundException('Payment record not found');
    }

    if (payment.status === PaymentStatus.COMPLETED) {
      return { status: 'success', message: 'Payment already verified' };
    }

    // Call Chapa verify
    try {
      const response = await this.chapaService.verify({ tx_ref });

      if (response.status === 'success' || response.data.status === 'success') {
        // Update Payment and Enrollment
        await this.prisma.$transaction(async (prisma) => {
          await prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.COMPLETED,
              paidAt: new Date(),
            },
          });

          await prisma.enrollment.update({
            where: { id: payment.enrollment.id },
            data: { status: 'active' },
          });
        });

        return { success: true, message: 'Payment verified successfully' };
      } else {
        // Handle failure?
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        });
        return {
          success: false,
          message: 'Payment verification failed at gateway',
        };
      }
    } catch (error) {
      console.error('Chapa verification error:', error);
      throw new BadRequestException('Could not verify payment');
    }
  }
}
