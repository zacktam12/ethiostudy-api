import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { getProductionFrontendUrl } from '../common/utils/frontend-url.util';
import { NotificationType } from '../../generated/prisma/enums';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface NotificationData {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  data?: Record<string, any>;
  sendEmail?: boolean;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private transporter: Transporter;
  private readonly fromEmail: string;
  private readonly appName: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    // Initialize email transporter
    const smtpHost = this.config.get<string>('SMTP_HOST');
    const smtpPort = this.config.get<number>('SMTP_PORT');
    const smtpUser = this.config.get<string>('SMTP_USER');
    const smtpPass = this.config.get<string>('SMTP_PASS');
    this.fromEmail =
      this.config.get<string>('FROM_EMAIL') || 'noreply@ethiostudy.com';
    this.appName = this.config.get<string>('APP_NAME') || 'EthioStudy';

    if (smtpHost && smtpUser && smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort || 587,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      this.logger.log('Email transporter initialized');
    } else {
      this.logger.warn(
        'SMTP not configured. Email notifications will be disabled.',
      );
    }
  }

  /**
   * Create in-app notification
   */
  async createNotification(notificationData: NotificationData): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: {
          userId: notificationData.userId,
          title: notificationData.title,
          message: notificationData.message,
          type: notificationData.type,
          data: notificationData.data || {},
          isRead: false,
        },
      });

      this.logger.log(
        `Notification created for user ${notificationData.userId}`,
      );

      // Send email if requested and configured
      if (notificationData.sendEmail && this.transporter) {
        await this.sendEmailNotification(notificationData);
      }
    } catch (error) {
      this.logger.error('Failed to create notification', error);
      throw error;
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    notificationData: NotificationData,
  ): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: notificationData.userId },
      });

      if (!user || !user.email) {
        this.logger.warn(
          `User ${notificationData.userId} not found or has no email`,
        );
        return;
      }

      const emailTemplate = this.getEmailTemplate(notificationData);

      await this.transporter.sendMail({
        from: `"${this.appName}" <${this.fromEmail}>`,
        to: user.email,
        subject: notificationData.title,
        html: emailTemplate,
        text: notificationData.message,
      });

      this.logger.log(`Email sent to ${user.email}`);
    } catch (error) {
      this.logger.error('Failed to send email notification', error);
      // Don't throw - email failure shouldn't break the main flow
    }
  }

  /**
   * Get user's notifications
   */
  async getUserNotifications(userId: string, unreadOnly = false) {
    const where: any = { userId };

    if (unreadOnly) {
      where.isRead = false;
    }

    const notifications = await this.prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });

    return {
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    };
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string, userId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      return {
        success: false,
        message: 'Notification not found',
      };
    }

    await this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });

    return {
      success: true,
      message: 'Notification marked as read',
    };
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return {
      success: true,
      message: 'All notifications marked as read',
    };
  }

  /**
   * Delete notification
   */
  async deleteNotification(notificationId: string, userId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      return {
        success: false,
        message: 'Notification not found',
      };
    }

    await this.prisma.notification.delete({
      where: { id: notificationId },
    });

    return {
      success: true,
      message: 'Notification deleted',
    };
  }

  // ==================== NOTIFICATION TRIGGERS ====================

  /**
   * Welcome email on registration
   */
  async sendWelcomeNotification(
    userId: string,
    userName: string,
    email: string,
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'Welcome to EthioStudy!',
      message: `Hi ${userName}, welcome to EthioStudy! Start exploring courses and enhance your learning journey.`,
      type: NotificationType.SYSTEM,
      sendEmail: true,
    });
  }

  /**
   * Enrollment confirmation
   */
  async sendEnrollmentConfirmation(
    userId: string,
    courseName: string,
    courseId: string,
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'Enrollment Confirmed!',
      message: `You have successfully enrolled in "${courseName}". Start learning now!`,
      type: NotificationType.ENROLLMENT,
      data: { courseId, courseName },
      sendEmail: true,
    });
  }

  /**
   * Payment confirmation
   */
  async sendPaymentConfirmation(
    userId: string,
    courseName: string,
    amount: number,
    transactionRef: string,
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'Payment Successful',
      message: `Your payment of ${amount} ETB for "${courseName}" has been confirmed. Transaction Ref: ${transactionRef}`,
      type: NotificationType.PAYMENT,
      data: { amount, transactionRef, courseName },
      sendEmail: true,
    });
  }

  /**
   * Course completion
   */
  async sendCourseCompletion(
    userId: string,
    courseName: string,
    courseId: string,
  ): Promise<void> {
    await this.createNotification({
      userId,
      title: 'Course Completed! 🎉',
      message: `Congratulations! You have successfully completed "${courseName}". Your certificate is ready for download.`,
      type: NotificationType.COURSE,
      data: { courseId, courseName },
      sendEmail: true,
    });
  }

  /**
   * Teacher application status update
   */
  async sendTeacherApplicationStatus(
    userId: string,
    status: 'APPROVED' | 'REJECTED',
    notes?: string,
  ): Promise<void> {
    const title =
      status === 'APPROVED'
        ? 'Teacher Application Approved!'
        : 'Teacher Application Update';

    const message =
      status === 'APPROVED'
        ? 'Congratulations! Your teacher application has been approved. You can now create and publish courses.'
        : `Your teacher application has been ${status.toLowerCase()}.${notes ? ` Notes: ${notes}` : ''}`;

    await this.createNotification({
      userId,
      title,
      message,
      type: NotificationType.VERIFICATION,
      data: { status, notes },
      sendEmail: true,
    });
  }

  /**
   * New rating on teacher's course
   */
  async sendNewRatingNotification(
    teacherId: string,
    courseName: string,
    rating: number,
    review?: string,
  ): Promise<void> {
    await this.createNotification({
      userId: teacherId,
      title: 'New Course Rating',
      message: `Your course "${courseName}" received a ${rating}-star rating.${review ? ` Review: "${review}"` : ''}`,
      type: NotificationType.COURSE,
      data: { courseName, rating, review },
      sendEmail: true,
    });
  }

  /**
   * New enrollment on teacher's course
   */
  async sendNewEnrollmentNotification(
    teacherId: string,
    courseName: string,
    studentName: string,
  ): Promise<void> {
    await this.createNotification({
      userId: teacherId,
      title: 'New Student Enrollment',
      message: `${studentName} has enrolled in your course "${courseName}".`,
      type: NotificationType.ENROLLMENT,
      data: { courseName, studentName },
      sendEmail: false, // In-app only to avoid spam
    });
  }

  /**
   * Password reset email
   */
  async sendPasswordResetEmail(
    email: string,
    userName: string,
    token: string,
  ): Promise<void> {
    const frontendUrl = getProductionFrontendUrl(
      this.config.get<string>('FRONTEND_URL'),
    );
    const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Your Password</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #6b7280; }
          .warning { background: #fef3cd; border: 1px solid #ffc107; padding: 10px; border-radius: 4px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${this.appName}</h1>
          </div>
          <div class="content">
            <h2>Reset Your Password</h2>
            <p>Hi ${userName},</p>
            <p>We received a request to reset your password. Click the button below to set a new password:</p>
            <a href="${resetUrl}" class="button">Reset Password</a>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #4F46E5;">${resetUrl}</p>
            <div class="warning">
              <p><strong>This link will expire in 1 hour.</strong></p>
              <p>If you did not request a password reset, please ignore this email.</p>
            </div>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} ${this.appName}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    if (this.transporter) {
      await this.transporter.sendMail({
        from: `"${this.appName}" <${this.fromEmail}>`,
        to: email,
        subject: 'Reset Your Password',
        html,
        text: `Hi ${userName}, reset your password at: ${resetUrl}`,
      });
      this.logger.log(`Password reset email sent to ${email}`);
    } else {
      this.logger.warn(
        `SMTP not configured. Password reset email not sent to ${email}`,
      );
    }
  }

  // ==================== EMAIL TEMPLATES ====================

  async sendVerificationEmail(
    email: string,
    userName: string,
    token: string,
  ): Promise<boolean> {
    try {
      const frontendUrl = getProductionFrontendUrl(
        this.config.get<string>('FRONTEND_URL'),
      );
      const verificationLink = `${frontendUrl}/verify-email?token=${encodeURIComponent(
        token,
      )}`;

      const title = 'Verify your email address';
      const message = `Hi ${userName}, please verify your email address.`;

      const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3730A3; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #3730A3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; font-weight: bold; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #6b7280; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>${this.appName} - ${title}</h2>
          </div>
          <div class="content">
            <p>${message}</p>
            <p>Click the button below to verify your email address. This link will expire in 24 hours.</p>
            <a href="${verificationLink}" class="button" style="color: #ffffff; background-color: #3730A3; text-decoration: none; display: inline-block; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Verify Email</a>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} ${this.appName}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
      `;

      if (this.transporter) {
        await this.transporter.sendMail({
          from: `"${this.appName}" <${this.fromEmail}>`,
          to: email,
          subject: title,
          html,
          text: `${message}\n\nPlease verify your email by clicking on this link: ${verificationLink}`,
        });
        const maskedEmail = email.replace(/^(.)(.*)(?=@)/, '$1***');
        this.logger.log(`Verification email sent to ${maskedEmail}`);
        return true;
      }
      return false;
    } catch (error) {
      this.logger.error('Failed to send verification email', error);
      return false;
    }
  }

  private getEmailTemplate(notificationData: NotificationData): string {
    const { title, message, type } = notificationData;
    const frontendUrl = getProductionFrontendUrl(
      this.config.get<string>('FRONTEND_URL'),
    );

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3730A3; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #3730A3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; font-weight: bold; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #6b7280; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${this.appName}</h1>
          </div>
          <div class="content">
            <h2>${title}</h2>
            <p>${message}</p>
            <a href="${frontendUrl}/my-learning" class="button" style="color: #ffffff; background-color: #3730A3; text-decoration: none; display: inline-block; padding: 12px 24px; border-radius: 6px; font-weight: bold;">Go to My Learning</a>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} ${this.appName}. All rights reserved.</p>
            <p>You received this email because you have an account on ${this.appName}.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}
