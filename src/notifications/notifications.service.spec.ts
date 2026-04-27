import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { NotificationType } from '../../generated/prisma/enums';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: PrismaService;

  const mockPrisma = {
    notification: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockConfig = {
    get: jest.fn((key: string) => {
      const config = {
        SMTP_HOST: 'smtp.test.com',
        SMTP_PORT: 587,
        SMTP_USER: 'test@test.com',
        SMTP_PASS: 'password',
        FROM_EMAIL: 'noreply@test.com',
        APP_NAME: 'TestApp',
        FRONTEND_URL: 'http://localhost:3000',
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createNotification', () => {
    it('should create in-app notification', async () => {
      mockPrisma.notification.create.mockResolvedValue({
        id: 'notif_1',
        userId: 'user_1',
        title: 'Test',
        message: 'Test message',
        type: NotificationType.SYSTEM,
      });

      await service.createNotification({
        userId: 'user_1',
        title: 'Test',
        message: 'Test message',
        type: NotificationType.SYSTEM,
        sendEmail: false,
      });

      expect(mockPrisma.notification.create).toHaveBeenCalledWith({
        data: {
          userId: 'user_1',
          title: 'Test',
          message: 'Test message',
          type: NotificationType.SYSTEM,
          data: {},
          isRead: false,
        },
      });
    });
  });

  describe('getUserNotifications', () => {
    it('should return user notifications', async () => {
      const mockNotifications = [
        { id: '1', title: 'Test 1', isRead: false },
        { id: '2', title: 'Test 2', isRead: true },
      ];

      mockPrisma.notification.findMany.mockResolvedValue(mockNotifications);
      mockPrisma.notification.count.mockResolvedValue(1);

      const result = await service.getUserNotifications('user_1');

      expect(result.success).toBe(true);
      expect(result.data.notifications).toHaveLength(2);
      expect(result.data.unreadCount).toBe(1);
    });

    it('should filter unread notifications only', async () => {
      mockPrisma.notification.findMany.mockResolvedValue([
        { id: '1', title: 'Test 1', isRead: false },
      ]);
      mockPrisma.notification.count.mockResolvedValue(1);

      await service.getUserNotifications('user_1', true);

      expect(mockPrisma.notification.findMany).toHaveBeenCalledWith({
        where: { userId: 'user_1', isRead: false },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue({
        id: 'notif_1',
        userId: 'user_1',
      });
      mockPrisma.notification.update.mockResolvedValue({
        id: 'notif_1',
        isRead: true,
      });

      const result = await service.markAsRead('notif_1', 'user_1');

      expect(result.success).toBe(true);
      expect(mockPrisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notif_1' },
        data: { isRead: true },
      });
    });

    it('should return error if notification not found', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue(null);

      const result = await service.markAsRead('notif_1', 'user_1');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Notification not found');
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read', async () => {
      mockPrisma.notification.updateMany.mockResolvedValue({ count: 5 });

      const result = await service.markAllAsRead('user_1');

      expect(result.success).toBe(true);
      expect(mockPrisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user_1', isRead: false },
        data: { isRead: true },
      });
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue({
        id: 'notif_1',
        userId: 'user_1',
      });
      mockPrisma.notification.delete.mockResolvedValue({ id: 'notif_1' });

      const result = await service.deleteNotification('notif_1', 'user_1');

      expect(result.success).toBe(true);
      expect(mockPrisma.notification.delete).toHaveBeenCalledWith({
        where: { id: 'notif_1' },
      });
    });

    it('should return error if notification not found', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue(null);

      const result = await service.deleteNotification('notif_1', 'user_1');

      expect(result.success).toBe(false);
      expect(result.message).toBe('Notification not found');
    });
  });

  describe('notification triggers', () => {
    beforeEach(() => {
      mockPrisma.notification.create.mockResolvedValue({ id: 'notif_1' });
    });

    it('should send welcome notification', async () => {
      await service.sendWelcomeNotification('user_1', 'John', 'john@test.com');

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Welcome to EthioStudy!',
            type: NotificationType.SYSTEM,
          }),
        }),
      );
    });

    it('should send enrollment confirmation', async () => {
      await service.sendEnrollmentConfirmation(
        'user_1',
        'Math Course',
        'course_1',
      );

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Enrollment Confirmed!',
            type: NotificationType.ENROLLMENT,
          }),
        }),
      );
    });

    it('should send payment confirmation', async () => {
      await service.sendPaymentConfirmation(
        'user_1',
        'Math Course',
        299.99,
        'tx_123',
      );

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Payment Successful',
            type: NotificationType.PAYMENT,
          }),
        }),
      );
    });

    it('should send course completion notification', async () => {
      await service.sendCourseCompletion('user_1', 'Math Course', 'course_1');

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Course Completed! 🎉',
            type: NotificationType.COURSE,
          }),
        }),
      );
    });

    it('should send teacher approval notification', async () => {
      await service.sendTeacherApplicationStatus('user_1', 'APPROVED');

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Teacher Application Approved!',
            type: NotificationType.VERIFICATION,
          }),
        }),
      );
    });

    it('should send teacher rejection notification', async () => {
      await service.sendTeacherApplicationStatus(
        'user_1',
        'REJECTED',
        'Insufficient credentials',
      );

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'Teacher Application Update',
            type: NotificationType.VERIFICATION,
          }),
        }),
      );
    });

    it('should send new rating notification', async () => {
      await service.sendNewRatingNotification(
        'user_1',
        'Math Course',
        5,
        'Great course!',
      );

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'New Course Rating',
            type: NotificationType.COURSE,
          }),
        }),
      );
    });

    it('should send new enrollment notification to teacher', async () => {
      await service.sendNewEnrollmentNotification(
        'user_1',
        'Math Course',
        'Student Name',
      );

      expect(mockPrisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_1',
            title: 'New Student Enrollment',
            type: NotificationType.ENROLLMENT,
          }),
        }),
      );
    });
  });
});
