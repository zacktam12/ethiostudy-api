import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ChapaService, InitializeOptions } from 'chapa-nestjs';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '../../generated/prisma/client';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import { PaymentStatus } from '../../generated/prisma/enums';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { getProductionFrontendUrl } from '../common/utils/frontend-url.util';

import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly chapaService: ChapaService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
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

    // 2. Clean up any expired pending enrollments first
    await this.cleanupExpiredPendingEnrollments(user.id, courseId);

    // 3. Check if already enrolled
    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: courseId,
        },
      },
    });

    if (existingEnrollment) {
      if (existingEnrollment.status === 'pending_payment') {
        // A previous payment attempt failed or was abandoned. Clean it up so the user
        // can immediately retry without waiting for the expiry window.
        await this.prisma.payment.deleteMany({
          where: { enrollmentId: existingEnrollment.id },
        });
        await this.prisma.enrollment.delete({
          where: { id: existingEnrollment.id },
        });
        this.logger.log(
          `Cleared stale pending_payment enrollment for user ${user.id}, course ${courseId} — allowing retry`,
        );
      } else {
        // status is 'active' or 'completed' — user genuinely already enrolled
        throw new ConflictException(
          'You are already enrolled in this course. Go to My Courses to access it.',
        );
      }
    }

    // 4. Create Transaction Reference
    const tx_ref = await this.chapaService.generateTransactionReference();

    // 5. Create Pending Payment & Enrollment Record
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

      const amount = course.discountPrice || course.price;
      const commissionRate = 15.0; // Platform commission percentage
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

    // 6. Initialize Chapa Payment
    const baseUrl =
      this.configService.get<string>('APP_URL') || 'http://localhost:3002';
    // Pick the first non-localhost frontend URL for Chapa return_url
    const frontendUrl = getProductionFrontendUrl(
      this.configService.get<string>('FRONTEND_URL'),
    );

    const initializeOptions: InitializeOptions = {
      first_name: user.firstName,
      last_name: user.lastName,
      email: user.email.trim(),
      currency: 'ETB',
      amount: String(payment.amount),
      tx_ref: tx_ref,
      callback_url: `${baseUrl}/api/v1/payments/webhook`,
      return_url: `${frontendUrl}/payment/success?tx_ref=${tx_ref}`,
      customization: {
        title: `Course ${course.title}`
          .replace(/[^a-zA-Z0-9\-_ .]/g, '')
          .substring(0, 16),
        description: `Enrollment fee`.substring(0, 16),
      },
    };

    try {
      const response = await this.chapaService.initialize(initializeOptions);

      return {
        success: true,
        message: 'Payment initialized',
        data: {
          paymentUrl: response.data.checkout_url,
          transactionId: tx_ref,
          amount: Number(payment.amount),
          currency: 'ETB',
        },
      };
    } catch (error: any) {
      // If Chapa fails (e.g. invalid URL, network error), delete the pending records
      // We do this inside a transaction to ensure both are deleted even if something else fails
      try {
        await this.prisma.$transaction([
          this.prisma.payment.delete({ where: { id: payment.id } }),
          this.prisma.enrollment.delete({
            where: { id: payment.enrollmentId },
          }),
        ]);
      } catch (rollbackError) {
        this.logger.error(
          'Failed to rollback pending payment records',
          rollbackError,
        );
      }

      this.logger.error(
        'Chapa initialization failed, rolled back pending payment',
        error,
      );

      throw new BadRequestException(
        'Payment provider initialization failed. Please try again.',
      );
    }
  }

  async checkoutCart(user: User) {
    // 1. Fetch user's cart items with published courses
    const cartItems = await this.prisma.cartItem.findMany({
      where: { userId: user.id },
      include: {
        course: {
          include: { teacher: true },
        },
      },
    });

    if (cartItems.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    // Filter out unpublished or free courses as a safety check
    const validItems = cartItems.filter(
      (item) => item.course.status === 'PUBLISHED' && item.course.price > 0,
    );

    if (validItems.length === 0) {
      throw new BadRequestException('No valid items in the cart to checkout');
    }

    // Clean up any expired pending enrollments first
    for (const item of validItems) {
      await this.cleanupExpiredPendingEnrollments(user.id, item.course.id);
    }

    // Check for existing active/completed enrollments to prevent double charging
    for (const item of validItems) {
      const existing = await this.prisma.enrollment.findUnique({
        where: {
          studentId_courseId: { studentId: user.id, courseId: item.course.id },
        },
      });
      if (existing) {
        if (existing.status === 'active' || existing.progress > 0) {
          throw new ConflictException(
            `You are already enrolled in '${item.course.title}'. Please remove it from the cart.`,
          );
        }
        // If pending payment, we let the transaction proceed (we'll delete old payment info below)
      }
    }

    // 2. Generate a single Transaction Reference
    const tx_ref = await this.chapaService.generateTransactionReference();

    let totalAmount = 0;

    // 3. Create all Enrollments and Payments inside a transaction
    await this.prisma.$transaction(async (prisma) => {
      for (const item of validItems) {
        const course = item.course;
        const amount = course.discountPrice || course.price;
        totalAmount += amount;

        const commissionRate = 15.0; // Dynamic config if needed
        const platformFee = amount * (commissionRate / 100);
        const teacherEarning = amount - platformFee;

        // Cleanup pending enrollments if they existed
        const existingEnrollment = await prisma.enrollment.findUnique({
          where: {
            studentId_courseId: { studentId: user.id, courseId: course.id },
          },
        });

        if (existingEnrollment) {
          await prisma.payment.deleteMany({
            where: { enrollmentId: existingEnrollment.id },
          });
          await prisma.enrollment.delete({
            where: { id: existingEnrollment.id },
          });
        }

        // Create Enrollment as pending
        const enrollment = await prisma.enrollment.create({
          data: {
            studentId: user.id,
            courseId: course.id,
            status: 'pending_payment',
            progress: 0,
          },
        });

        // Create Payment record bound to the single tx_ref
        await prisma.payment.create({
          data: {
            enrollmentId: enrollment.id,
            amount,
            platformFee,
            teacherEarning,
            commissionRate,
            chapaTxRef: tx_ref,
            teacherProfileId: course.teacherId,
          },
        });
      }
    });

    // 4. Initialize Payment with Chapa using the Total Amount
    const baseUrl =
      this.configService.get<string>('APP_URL') || 'http://localhost:3002';
    const frontendUrl = getProductionFrontendUrl(
      this.configService.get<string>('FRONTEND_URL'),
    );

    try {
      const response = await this.chapaService.initialize({
        first_name: user.firstName,
        last_name: user.lastName,
        email: user.email,
        currency: 'ETB',
        amount: totalAmount.toString(),
        tx_ref: tx_ref,
        callback_url: `${baseUrl}/api/v1/payments/webhook`,
        return_url: `${frontendUrl}/payment/success?tx_ref=${tx_ref}`,
        customization: {
          title: 'Cart Checkout',
          description: `Enrollment for ${validItems.length} courses`,
        },
      });

      return {
        success: true,
        message: 'Cart checkout initialized successfully',
        data: {
          paymentUrl: response.data.checkout_url,
          transactionId: tx_ref,
          amount: totalAmount,
          currency: 'ETB',
        },
      };
    } catch (error) {
      // Rollback all pending records on chapa initialize failure
      await this.prisma.$transaction(async (prisma) => {
        const enrollments = await prisma.enrollment.findMany({
          where: { studentId: user.id, payment: { chapaTxRef: tx_ref } },
        });
        await prisma.payment.deleteMany({ where: { chapaTxRef: tx_ref } });
        for (const enrol of enrollments) {
          await prisma.enrollment.delete({ where: { id: enrol.id } });
        }
      });

      this.logger.error('Chapa cart initialization failed', error);
      throw new BadRequestException(
        'Payment provider initialization failed. Please try again.',
      );
    }
  }

  async verifyPayment(tx_ref: string) {
    // Check if payments exist
    const payments = await this.prisma.payment.findMany({
      where: { chapaTxRef: tx_ref },
      include: {
        enrollment: {
          include: { course: true },
        },
      },
    });

    if (!payments || payments.length === 0) {
      throw new NotFoundException('Payment record not found');
    }

    // Check if they are already completed
    const alreadyCompleted = payments.every(
      (p) => p.status === PaymentStatus.COMPLETED,
    );

    if (alreadyCompleted) {
      return {
        success: true,
        data: {
          transactionId: tx_ref,
          status: 'SUCCESS',
          amount: payments.reduce((acc, p) => acc + Number(p.amount), 0),
          verifiedAt: payments[0].paidAt?.toISOString(),
          enrollmentStatus: 'ACTIVE',
        },
      };
    }

    // Call Chapa verify
    try {
      const response = await this.chapaService.verify({ tx_ref });

      if (response.status === 'success' || response.data.status === 'success') {
        // Update all Payments and Enrollments
        await this.prisma.$transaction(async (prisma) => {
          for (const payment of payments) {
            if (payment.status === PaymentStatus.COMPLETED) continue;

            // 1. Mark Payment as COMPLETED
            await prisma.payment.update({
              where: { id: payment.id },
              data: {
                status: PaymentStatus.COMPLETED,
                paidAt: new Date(),
              },
            });

            // 2. Activate Enrollment
            await prisma.enrollment.update({
              where: { id: payment.enrollment.id },
              data: { status: 'active' },
            });

            // 3. Update Teacher's Total Earnings & Available Balance
            if (payment.teacherProfileId) {
              await prisma.teacherProfile.update({
                where: { id: payment.teacherProfileId },
                data: {
                  totalEarnings: {
                    increment: payment.teacherEarning,
                  },
                  availableBalance: {
                    increment: payment.teacherEarning,
                  },
                },
              });
            }

            // 4. Update Course Enrollment Count
            await prisma.course.update({
              where: { id: payment.enrollment.courseId },
              data: {
                totalEnrollments: {
                  increment: 1,
                },
              },
            });

            // 5. If this payment came from a checkout cart, remove the item from cart
            await prisma.cartItem.deleteMany({
              where: {
                userId: payment.enrollment.studentId,
                courseId: payment.enrollment.courseId,
              },
            });
          }
        });

        // Send payment confirmation notification(s)
        try {
          for (const payment of payments) {
            if (payment.status !== PaymentStatus.COMPLETED) {
              // only send for newly verified
              await this.notificationsService.sendPaymentConfirmation(
                payment.enrollment.studentId,
                payment.enrollment.course.title,
                Number(payment.amount),
                tx_ref,
              );
            }
          }
        } catch (error) {
          this.logger.error(
            `Failed to send payment confirmation for tx_ref ${tx_ref}`,
            error,
          );
        }

        return {
          success: true,
          data: {
            transactionId: tx_ref,
            status: 'SUCCESS',
            amount: payments.reduce((acc, p) => acc + Number(p.amount), 0),
            verifiedAt: new Date().toISOString(),
            enrollmentStatus: 'ACTIVE',
          },
        };
      } else {
        // Handle failure by failing all payments
        for (const payment of payments) {
          if (payment.status !== PaymentStatus.COMPLETED) {
            await this.prisma.payment.update({
              where: { id: payment.id },
              data: { status: PaymentStatus.FAILED },
            });
          }
        }
        return {
          success: false,
          data: {
            transactionId: tx_ref,
            status: 'FAILED',
            amount: payments.reduce((acc, p) => acc + Number(p.amount), 0),
            verifiedAt: null,
            enrollmentStatus: 'FAILED',
          },
        };
      }
    } catch (error) {
      this.logger.error('Chapa verification error:', error);
      throw new BadRequestException('Could not verify payment');
    }
  }

  async checkEnrollmentStatus(userId: string, courseId: string) {
    // Clean up any expired pending enrollments first
    await this.cleanupExpiredPendingEnrollments(userId, courseId);
    
    // Check current enrollment status
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId: courseId,
        },
      },
      include: {
        payment: true
      }
    });

    if (!enrollment) {
      return {
        enrolled: false,
        status: null,
        paymentStatus: null
      };
    }

    return {
      enrolled: true,
      status: enrollment.status,
      paymentStatus: enrollment.payment?.status || null,
      createdAt: enrollment.createdAt
    };
  }

  private async cleanupExpiredPendingEnrollments(userId: string, courseId: string) {
    // Find any pending_payment enrollments older than 1 hour.
    // NOTE: Individual retries are handled directly in initializePayment regardless of age.
    // This method is a safety net for truly abandoned sessions (e.g. browser closed).
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const expiredEnrollments = await this.prisma.enrollment.findMany({
      where: {
        studentId: userId,
        courseId: courseId,
        status: 'pending_payment',
        createdAt: {
          lt: oneHourAgo,
        },
      },
      include: {
        payment: true,
      },
    });

    if (expiredEnrollments.length > 0) {
      await this.prisma.$transaction(async (prisma) => {
        for (const enrollment of expiredEnrollments) {
          // Delete associated payments first (one-to-one, use deleteMany for safety)
          await prisma.payment.deleteMany({
            where: { enrollmentId: enrollment.id },
          });
          await prisma.enrollment.delete({
            where: { id: enrollment.id },
          });
        }
      });

      this.logger.log(
        `Cleaned up ${expiredEnrollments.length} expired pending enrollments for user ${userId}, course ${courseId}`,
      );
    }
  }

  async handleWebhook(body: any, signature: string) {
    // 1. Validate Webhook Signature
    const secret =
      this.configService.get<string>('CHAPA_WEBHOOK_SECRET') ||
      this.configService.get<string>('CHAPA_SECRET_KEY');

    // signature validation
    // Since we also perform a direct API verification (`verifyPayment`) below,
    // we can rely on that as our primary security mechanism against spoofed webhooks.

    if (secret && signature) {
      try {
        const hash = crypto
          .createHmac('sha256', secret)
          .update(JSON.stringify(body))
          .digest('hex');

        // Only log warning for debugging, don't block.
        // The real security check happens in step 3 via Chapa API.
        if (hash !== signature) {
          this.logger.debug(
            `Webhook signature check failed (likely due to JSON formatting). metrics: body_hash=${hash}, signature=${signature}`,
          );
        }
      } catch (e) {
        this.logger.debug('Error checking signature', e);
      }
    }

    // 2. Extract Transaction Reference
    // Chapa webhook payload structure: { event: '...', data: { tx_ref: '...' } } or { ... tx_ref: '...' } depending on version
    // We look for tx_ref in multiple places to be robust.
    const eventData = body.data || body;
    const tx_ref = eventData.tx_ref || eventData.reference || body.tx_ref;

    if (!tx_ref) {
      // If we can't find reference, we can't update payment.
      // Return 200 to acknowledge receipt and stop retries (since we can't process it anyway).
      this.logger.error(
        'Transaction reference not found in webhook payload',
        body,
      );
      return { success: false, message: 'Transaction reference missing' };
    }

    // 3. Verify Payment Status with Chapa (Double Check)
    // We reuse verifyPayment to ensure consistency and security.
    try {
      const result = await this.verifyPayment(tx_ref);
      this.logger.log(
        `Webhook processed for tx_ref: ${tx_ref}. Status: ${result.success ? 'Success' : 'Failed'}`,
      );
      return { success: true, message: 'Webhook processed successfully' };
    } catch (error) {
      this.logger.error(`Webhook processing failed for ${tx_ref}`, error);
      // Return 200 to acknowledge receipt to Chapa to prevent retries loop
      return { success: true, message: 'Webhook processed with error' };
    }
  }
}
