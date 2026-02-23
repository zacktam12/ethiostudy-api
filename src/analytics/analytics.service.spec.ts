import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let prisma: PrismaService;

  const mockPrisma = {
    teacherProfile: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
    },
    user: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getTeacherAnalytics', () => {
    const userId = 'user_123';
    const teacherId = 'teacher_123';

    it('should throw ForbiddenException if teacher profile not found', async () => {
      mockPrisma.teacherProfile.findUnique.mockResolvedValue(null);

      await expect(service.getTeacherAnalytics(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should return teacher analytics successfully', async () => {
      mockPrisma.teacherProfile.findUnique.mockResolvedValue({
        id: teacherId,
        userId,
      });

      mockPrisma.course.findMany.mockResolvedValue([
        {
          id: 'course_1',
          title: 'Test Course',
          enrollments: [
            {
              studentId: 'student_1',
              createdAt: new Date('2024-01-15'),
              payment: {
                status: 'COMPLETED',
                teacherEarning: 100,
              },
            },
            {
              studentId: 'student_2',
              createdAt: new Date('2024-01-16'),
              payment: {
                status: 'COMPLETED',
                teacherEarning: 150,
              },
            },
          ],
          ratings: [
            { ratingValue: 5 },
            { ratingValue: 4 },
          ],
        },
      ]);

      const result = await service.getTeacherAnalytics(userId);

      expect(result.success).toBe(true);
      expect(result.data.totalRevenue).toBe(250);
      expect(result.data.totalEnrollments).toBe(2);
      expect(result.data.totalStudents).toBe(2);
      expect(result.data.averageRating).toBe(4.5);
      expect(result.data.courseStats).toHaveLength(1);
      expect(result.data.enrollmentTrend).toHaveLength(2);
    });

    it('should filter by date range', async () => {
      mockPrisma.teacherProfile.findUnique.mockResolvedValue({
        id: teacherId,
        userId,
      });

      mockPrisma.course.findMany.mockResolvedValue([
        {
          id: 'course_1',
          title: 'Test Course',
          createdAt: new Date('2024-01-01'),
          enrollments: [
            {
              studentId: 'student_1',
              createdAt: new Date('2024-01-10'),
              payment: {
                status: 'COMPLETED',
                teacherEarning: 100,
              },
            },
            {
              studentId: 'student_2',
              createdAt: new Date('2024-02-10'),
              payment: {
                status: 'COMPLETED',
                teacherEarning: 150,
              },
            },
          ],
          ratings: [{ ratingValue: 5 }],
        },
      ]);

      const result = await service.getTeacherAnalytics(userId, {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
      });

      expect(result.success).toBe(true);
      expect(result.data.totalRevenue).toBe(100); // Only January enrollment
      expect(result.data.totalEnrollments).toBe(1);
    });

    it('should handle courses with no enrollments', async () => {
      mockPrisma.teacherProfile.findUnique.mockResolvedValue({
        id: teacherId,
        userId,
      });

      mockPrisma.course.findMany.mockResolvedValue([
        {
          id: 'course_1',
          title: 'Empty Course',
          enrollments: [],
          ratings: [],
        },
      ]);

      const result = await service.getTeacherAnalytics(userId);

      expect(result.success).toBe(true);
      expect(result.data.totalRevenue).toBe(0);
      expect(result.data.totalEnrollments).toBe(0);
      expect(result.data.averageRating).toBe(0);
    });
  });

  describe('getAdminAnalytics', () => {
    it('should return platform-wide analytics', async () => {
      mockPrisma.teacherProfile.findMany.mockResolvedValue([
        { id: 'teacher_1', user: { firstName: 'John', lastName: 'Doe' } },
        { id: 'teacher_2', user: { firstName: 'Jane', lastName: 'Smith' } },
      ]);
      mockPrisma.course.findMany.mockResolvedValue([
        {
          id: 'course_1',
          title: 'Course 1',
          teacherId: 'teacher_1',
          enrollments: [
            {
              studentId: 'student_1',
              createdAt: new Date('2024-01-15'),
              payment: {
                status: 'COMPLETED',
                amount: 200,
                teacherEarning: 170,
                platformFee: 30,
              },
            },
          ],
          ratings: [{ ratingValue: 5 }],
          teacher: {
            user: {
              firstName: 'John',
              lastName: 'Doe',
            },
          },
        },
        {
          id: 'course_2',
          title: 'Course 2',
          teacherId: 'teacher_2',
          enrollments: [
            {
              studentId: 'student_2',
              createdAt: new Date('2024-01-16'),
              payment: {
                status: 'COMPLETED',
                amount: 300,
                teacherEarning: 255,
                platformFee: 45,
              },
            },
          ],
          ratings: [{ ratingValue: 4 }],
          teacher: {
            user: {
              firstName: 'Jane',
              lastName: 'Smith',
            },
          },
        },
      ]);

      mockPrisma.user.count.mockResolvedValue(100);

      const result = await service.getAdminAnalytics();

      expect(result.success).toBe(true);
      expect(result.data.platformStats.totalRevenue).toBe(500);
      expect(result.data.platformStats.totalTeacherEarnings).toBe(425);
      expect(result.data.platformStats.totalPlatformFees).toBe(75);
      expect(result.data.platformStats.totalEnrollments).toBe(2);
      expect(result.data.platformStats.averageRating).toBe(4.5);
      expect(result.data.popularCourses).toHaveLength(2);
      expect(result.data.topTeachers).toHaveLength(2);
    });

    it('should filter admin analytics by date range', async () => {
      mockPrisma.teacherProfile.findMany.mockResolvedValue([
        { id: 'teacher_1', user: { firstName: 'John', lastName: 'Doe' } },
      ]);
      mockPrisma.course.findMany.mockResolvedValue([
        {
          id: 'course_1',
          title: 'Course 1',
          teacherId: 'teacher_1',
          enrollments: [
            {
              studentId: 'student_1',
              createdAt: new Date('2024-01-10'),
              payment: {
                status: 'COMPLETED',
                amount: 200,
                teacherEarning: 170,
                platformFee: 30,
              },
            },
            {
              studentId: 'student_2',
              createdAt: new Date('2024-02-10'),
              payment: {
                status: 'COMPLETED',
                amount: 300,
                teacherEarning: 255,
                platformFee: 45,
              },
            },
          ],
          ratings: [{ ratingValue: 5 }],
          teacher: {
            user: {
              firstName: 'John',
              lastName: 'Doe',
            },
          },
        },
      ]);

      mockPrisma.user.count.mockResolvedValue(100);

      const result = await service.getAdminAnalytics({
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-01-31'),
      });

      expect(result.success).toBe(true);
      expect(result.data.platformStats.totalRevenue).toBe(200); // Only January
      expect(result.data.platformStats.totalEnrollments).toBe(1);
    });

    it('should handle empty platform data', async () => {
      mockPrisma.teacherProfile.findMany.mockResolvedValue([]);
      mockPrisma.course.findMany.mockResolvedValue([]);
      mockPrisma.user.count.mockResolvedValue(0);

      const result = await service.getAdminAnalytics();

      expect(result.success).toBe(true);
      expect(result.data.platformStats.totalRevenue).toBe(0);
      expect(result.data.platformStats.totalEnrollments).toBe(0);
      expect(result.data.popularCourses).toHaveLength(0);
    });
  });
});
