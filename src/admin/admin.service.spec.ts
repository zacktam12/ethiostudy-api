import { Test, TestingModule } from '@nestjs/testing';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CourseStatus, VerificationStatus } from '../../generated/prisma/enums';
import { NotificationsService } from '../notifications/notifications.service';

describe('AdminService', () => {
  let service: AdminService;

  const mockNotificationsService = {
    sendTeacherApplicationStatus: jest.fn(),
    createNotification: jest.fn(),
  };

  const mockPrisma = {
    $transaction: jest.fn((callback) => {
      if (typeof callback === 'function') {
        return callback(mockPrisma);
      }
      return Promise.all(callback);
    }),
    teacherVerification: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    teacherProfile: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    user: {
      update: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ==================== COURSE MANAGEMENT TESTS ====================

  describe('getAllCourses', () => {
    it('should return all courses with statistics', async () => {
      const mockCourses = [
        {
          id: 'course_1',
          title: 'Test Course',
          status: CourseStatus.PUBLISHED,
          publishedAt: new Date('2024-01-15'),
          createdAt: new Date('2024-01-01'),
          teacher: {
            user: {
              firstName: 'John',
              lastName: 'Doe',
              email: 'john@test.com',
            },
          },
          category: { name: 'Math' },
          enrollments: [
            { payment: { amount: 100 } },
            { payment: { amount: 150 } },
          ],
          ratings: [{ ratingValue: 5 }, { ratingValue: 4 }],
        },
      ];

      mockPrisma.course.findMany.mockResolvedValue(mockCourses);
      mockPrisma.course.count.mockResolvedValue(1);

      const result = await service.getAllCourses({
        page: 1,
        limit: 20,
      });

      expect(result.courses).toHaveLength(1);
      expect(result.courses[0].enrollments).toBe(2);
      expect(result.courses[0].revenue).toBe(250);
      expect(result.courses[0].rating).toBe(4.5);
      expect(result.pagination.total).toBe(1);
    });

    it('should filter by status', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.getAllCourses({
        status: CourseStatus.PUBLISHED,
        page: 1,
        limit: 20,
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: CourseStatus.PUBLISHED,
          }),
        }),
      );
    });

    it('should search courses by title', async () => {
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.course.count.mockResolvedValue(0);

      await service.getAllCourses({
        search: 'calculus',
        page: 1,
        limit: 20,
      });

      expect(mockPrisma.course.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { title: { contains: 'calculus', mode: 'insensitive' } },
              { description: { contains: 'calculus', mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });
  });

  describe('unpublishCourse', () => {
    it('should unpublish a published course', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PUBLISHED,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.DRAFT,
      });

      mockPrisma.notification.create.mockResolvedValue({ id: 'notif_1' });

      const result = await service.unpublishCourse('course_1', 'admin_1');

      expect(result.status).toBe(CourseStatus.DRAFT);
      expect(mockPrisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course_1' },
        data: {
          status: CourseStatus.DRAFT,
          publishedAt: null,
        },
      });
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'teacher_1',
        title: 'Course Unpublished',
        message: 'Your course "Test Course" has been unpublished by an administrator.',
        type: 'COURSE',
        data: { courseId: 'course_1', courseTitle: 'Test Course' },
        sendEmail: true,
      });
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(service.unpublishCourse('invalid_id', 'admin_1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if course already draft', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.DRAFT,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      await expect(service.unpublishCourse('course_1', 'admin_1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('deleteCourse', () => {
    it('should delete course with no enrollments', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.DRAFT,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
        enrollments: [],
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.REJECTED,
      });

      mockNotificationsService.createNotification.mockResolvedValue({ id: 'notif_1' });

      const result = await service.deleteCourse('course_1', 'admin_1');

      expect(result.status).toBe(CourseStatus.REJECTED);
      expect(mockPrisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course_1' },
        data: {
          status: CourseStatus.REJECTED,
        },
      });
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'teacher_1',
        title: 'Course Deleted',
        message: 'Your course "Test Course" has been deleted by an administrator.',
        type: 'COURSE',
        data: { courseId: 'course_1', courseTitle: 'Test Course' },
        sendEmail: true,
      });
    });

    it('should throw BadRequestException if course has enrollments', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PUBLISHED,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
        enrollments: [{ id: 'enrollment_1' }, { id: 'enrollment_2' }],
      });

      await expect(service.deleteCourse('course_1', 'admin_1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(service.deleteCourse('invalid_id', 'admin_1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
