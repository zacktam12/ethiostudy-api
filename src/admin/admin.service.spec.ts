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

  // ==================== GET VERIFICATION BY ID TESTS ====================

  describe('getVerificationById', () => {
    it('should return verification details with teacher and user info', async () => {
      const mockVerification = {
        id: 'verification_1',
        status: VerificationStatus.PENDING,
        documentUrl: '/uploads/verifications/doc.pdf',
        documentType: 'national_id',
        adminNotes: null,
        reviewedAt: null,
        reviewedBy: null,
        createdAt: new Date('2024-01-20T08:00:00Z'),
        teacher: {
          id: 'teacher_1',
          headline: 'Math Teacher',
          user: {
            id: 'user_1',
            firstName: 'Abebe',
            lastName: 'Kebede',
            email: 'abebe@example.com',
          },
        },
      };

      mockPrisma.teacherVerification.findUnique.mockResolvedValue(
        mockVerification,
      );

      const result = await service.getVerificationById('verification_1');

      expect(result.id).toBe('verification_1');
      expect(result.status).toBe(VerificationStatus.PENDING);
      expect(result.documentUrl).toBe('/uploads/verifications/doc.pdf');
      expect(result.documentType).toBe('national_id');
      expect(result.teacher.id).toBe('teacher_1');
      expect(result.teacher.headline).toBe('Math Teacher');
      expect(result.teacher.user.firstName).toBe('Abebe');
      expect(result.teacher.user.lastName).toBe('Kebede');
      expect(result.teacher.user.email).toBe('abebe@example.com');
    });

    it('should return verification with admin notes if reviewed', async () => {
      const mockVerification = {
        id: 'verification_1',
        status: VerificationStatus.APPROVED,
        documentUrl: '/uploads/verifications/doc.pdf',
        documentType: 'degree_certificate',
        adminNotes: 'Documents verified',
        reviewedAt: new Date('2024-01-21T10:00:00Z'),
        reviewedBy: 'admin_1',
        createdAt: new Date('2024-01-20T08:00:00Z'),
        teacher: {
          id: 'teacher_1',
          headline: 'Science Teacher',
          user: {
            id: 'user_1',
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
          },
        },
      };

      mockPrisma.teacherVerification.findUnique.mockResolvedValue(
        mockVerification,
      );

      const result = await service.getVerificationById('verification_1');

      expect(result.status).toBe(VerificationStatus.APPROVED);
      expect(result.adminNotes).toBe('Documents verified');
      expect(result.reviewedBy).toBe('admin_1');
      expect(result.reviewedAt).toEqual(new Date('2024-01-21T10:00:00Z'));
    });

    it('should throw NotFoundException if verification not found', async () => {
      mockPrisma.teacherVerification.findUnique.mockResolvedValue(null);

      await expect(service.getVerificationById('invalid_id')).rejects.toThrow(
        NotFoundException,
      );
    });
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
        message:
          'Your course "Test Course" has been unpublished by an administrator.',
        type: 'COURSE',
        data: { courseId: 'course_1', courseTitle: 'Test Course' },
        sendEmail: true,
      });
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.unpublishCourse('invalid_id', 'admin_1'),
      ).rejects.toThrow(NotFoundException);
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

      await expect(
        service.unpublishCourse('course_1', 'admin_1'),
      ).rejects.toThrow(BadRequestException);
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

      mockNotificationsService.createNotification.mockResolvedValue({
        id: 'notif_1',
      });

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
        message:
          'Your course "Test Course" has been deleted by an administrator.',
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

      await expect(
        service.deleteCourse('invalid_id', 'admin_1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== COURSE APPROVAL / REJECTION TESTS ====================

  describe('approveCourse', () => {
    it('should approve a course pending review', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PENDING_REVIEW,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PUBLISHED,
        updatedAt: new Date('2024-01-21T11:00:00Z'),
      });

      mockNotificationsService.createNotification.mockResolvedValue({
        id: 'notif_1',
      });

      const result = await service.approveCourse(
        'course_1',
        'Looks great!',
        'admin_1',
      );

      expect(result.status).toBe(CourseStatus.PUBLISHED);
      expect(mockPrisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course_1' },
        data: {
          status: CourseStatus.PUBLISHED,
          publishedAt: expect.any(Date),
        },
      });
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'teacher_1',
        title: 'Course Approved!',
        message:
          'Your course "Test Course" has been approved and is now published. Admin notes: Looks great!',
        type: 'COURSE',
        data: {
          courseId: 'course_1',
          courseTitle: 'Test Course',
          notes: 'Looks great!',
        },
        sendEmail: true,
      });
    });

    it('should approve course without notes', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PENDING_REVIEW,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PUBLISHED,
        updatedAt: new Date(),
      });

      await service.approveCourse('course_1', '', 'admin_1');

      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Your course "Test Course" has been approved and is now published.',
        }),
      );
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.approveCourse('invalid_id', '', 'admin_1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if course is not pending review', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PUBLISHED,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      await expect(
        service.approveCourse('course_1', '', 'admin_1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('rejectCourse', () => {
    it('should reject a course pending review', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PENDING_REVIEW,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.REJECTED,
        updatedAt: new Date('2024-01-21T11:05:00Z'),
      });

      mockNotificationsService.createNotification.mockResolvedValue({
        id: 'notif_1',
      });

      const result = await service.rejectCourse(
        'course_1',
        'Content does not meet quality standards.',
        'admin_1',
      );

      expect(result.status).toBe(CourseStatus.REJECTED);
      expect(mockPrisma.course.update).toHaveBeenCalledWith({
        where: { id: 'course_1' },
        data: {
          status: CourseStatus.REJECTED,
        },
      });
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith({
        userId: 'teacher_1',
        title: 'Course Rejected',
        message:
          'Your course "Test Course" has been rejected. Reason: Content does not meet quality standards.',
        type: 'COURSE',
        data: {
          courseId: 'course_1',
          courseTitle: 'Test Course',
          notes: 'Content does not meet quality standards.',
        },
        sendEmail: true,
      });
    });

    it('should reject course without notes', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.PENDING_REVIEW,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      mockPrisma.course.update.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.REJECTED,
        updatedAt: new Date(),
      });

      await service.rejectCourse('course_1', '', 'admin_1');

      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Your course "Test Course" has been rejected. Please review and resubmit.',
        }),
      );
    });

    it('should throw NotFoundException if course not found', async () => {
      mockPrisma.course.findUnique.mockResolvedValue(null);

      await expect(
        service.rejectCourse('invalid_id', '', 'admin_1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if course is not pending review', async () => {
      mockPrisma.course.findUnique.mockResolvedValue({
        id: 'course_1',
        title: 'Test Course',
        status: CourseStatus.DRAFT,
        teacher: {
          userId: 'teacher_1',
          user: { firstName: 'John', lastName: 'Doe' },
        },
      });

      await expect(
        service.rejectCourse('course_1', '', 'admin_1'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
