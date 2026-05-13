import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { AdminCoursesQueryDto } from './dto/admin-courses-query.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { UserRole, VerificationStatus } from '../../generated/prisma/client';
import { CourseStatus } from '../../generated/prisma/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { FileService } from '../file/file.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly fileService: FileService,
  ) {}

  async suspendUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException('Cannot suspend an admin user');
    }

    if (user.isSuspended)
      throw new BadRequestException('User is already suspended');

    await this.prisma.user.update({
      where: { id: userId },
      data: { isSuspended: true },
    });

    return { message: 'User suspended successfully' };
  }

  async unsuspendUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.isSuspended)
      throw new BadRequestException('User is not suspended');

    await this.prisma.user.update({
      where: { id: userId },
      data: { isSuspended: false },
    });

    return { message: 'User unsuspended successfully' };
  }

  async promoteToAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (user.role === UserRole.ADMIN) {
      throw new BadRequestException('User is already an admin');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { role: UserRole.ADMIN },
    });

    return { message: 'User successfully promoted to admin' };
  }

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
        documentUrl: this.fileService.resolveUrl(v.documentUrl),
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

  async getVerificationById(verificationId: string) {
    const verification = await this.prisma.teacherVerification.findUnique({
      where: { id: verificationId },
      include: {
        teacher: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!verification) {
      throw new NotFoundException('Verification not found');
    }

    return {
      id: verification.id,
      status: verification.status,
      documentUrl: this.fileService.resolveUrl(verification.documentUrl),
      documentType: verification.documentType,
      adminNotes: verification.adminNotes,
      reviewedAt: verification.reviewedAt,
      reviewedBy: verification.reviewedBy,
      createdAt: verification.createdAt,
      teacher: {
        id: verification.teacher.id,
        headline: verification.teacher.headline,
        bio: verification.teacher.bio,
        socialLinks: verification.teacher.socialLinks,
        expertise: verification.teacher.expertise,
        user: {
          id: verification.teacher.user.id,
          firstName: verification.teacher.user.firstName,
          lastName: verification.teacher.user.lastName,
          email: verification.teacher.user.email,
          avatarUrl: this.fileService.resolveUrl(
            verification.teacher.user.avatarUrl,
          ),
        },
      },
    };
  }

  async approveTeacher(verificationId: string, notes: string, adminId: string) {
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

      return updatedVerification;
    });

    // Create Notification with Email
    await this.notificationsService.sendTeacherApplicationStatus(
      verification.teacher.userId,
      'APPROVED',
      notes,
    );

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

  async rejectTeacher(verificationId: string, notes: string, adminId: string) {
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

      await this.notificationsService.sendTeacherApplicationStatus(
        verification.teacher.userId,
        'REJECTED',
        notes,
      );

      return updatedVerification;
    });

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

  // ==================== USER MANAGEMENT ====================

  async getUsers(query: AdminUsersQueryDto) {
    const {
      page = 1,
      limit = 20,
      search,
      role,
      isSuspended,
      sortBy = 'createdAt',
      order = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    const whereClause: any = {};

    if (search) {
      whereClause.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role) {
      whereClause.role = role;
    }

    if (typeof isSuspended === 'boolean') {
      whereClause.isSuspended = isSuspended;
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where: whereClause,
        include: {
          teacherProfile: {
            select: {
              id: true,
              headline: true,
              status: true,
            },
          },
        },
        orderBy: {
          [sortBy]: order,
        },
        skip,
        take: limit,
      }),
      this.prisma.user.count({
        where: whereClause,
      }),
    ]);

    const formattedUsers = users.map((user) => ({
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      avatarUrl: this.fileService.resolveUrl(user.avatarUrl),
      isSuspended: user.isSuspended,
      createdAt: user.createdAt,
      teacherProfile: user.teacherProfile || undefined,
    }));

    return {
      users: formattedUsers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ==================== COURSE MANAGEMENT ====================

  async getAllCourses(query: AdminCoursesQueryDto) {
    const {
      page = 1,
      limit = 20,
      status,
      category,
      search,
      sortBy = 'createdAt',
      order = 'desc',
    } = query;
    const skip = (page - 1) * limit;

    const whereClause: any = {};

    if (status) {
      whereClause.status = status;
    }

    if (category) {
      whereClause.category = {
        slug: category,
      };
    }

    if (search) {
      whereClause.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [courses, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where: whereClause,
        include: {
          teacher: {
            include: {
              user: true,
            },
          },
          category: true,
          enrollments: {
            include: {
              payment: true,
            },
          },
          ratings: true,
        },
        orderBy: {
          [sortBy]: order,
        },
        skip,
        take: limit,
      }),
      this.prisma.course.count({
        where: whereClause,
      }),
    ]);

    const formattedCourses = courses.map((course) => {
      const enrollments = course.enrollments.length;
      const revenue = course.enrollments.reduce((sum, e) => {
        return sum + (e.payment?.amount || 0);
      }, 0);
      const avgRating =
        course.ratings.length > 0
          ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
            course.ratings.length
          : 0;

      return {
        id: course.id,
        title: course.title,
        status: course.status,
        teacher: {
          name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
          email: course.teacher.user.email,
        },
        category: course.category.name,
        enrollments,
        rating: Number(avgRating.toFixed(1)),
        revenue: Number(revenue.toFixed(2)),
        publishedAt: course.publishedAt,
        createdAt: course.createdAt,
      };
    });

    return {
      courses: formattedCourses,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async unpublishCourse(courseId: string, adminId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        teacher: {
          include: { user: true },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.status === CourseStatus.DRAFT) {
      throw new BadRequestException('Course is already in draft status');
    }

    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        status: CourseStatus.DRAFT,
        publishedAt: null,
      },
    });

    // Notify teacher with email
    await this.notificationsService.createNotification({
      userId: course.teacher.userId,
      title: 'Course Unpublished',
      message: `Your course "${course.title}" has been unpublished by an administrator.`,
      type: 'COURSE',
      data: { courseId, courseTitle: course.title },
      sendEmail: true,
    });

    console.log(`Admin ${adminId} UNPUBLISHED course ${courseId}`);

    return {
      id: updatedCourse.id,
      title: updatedCourse.title,
      status: updatedCourse.status,
      unpublishedAt: new Date(),
    };
  }

  async deleteCourse(courseId: string, adminId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        teacher: {
          include: { user: true },
        },
        enrollments: true,
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Check if course has active enrollments
    const activeEnrollments = course.enrollments.length;
    if (activeEnrollments > 0) {
      throw new BadRequestException(
        `Cannot delete course with ${activeEnrollments} active enrollments. Consider unpublishing instead.`,
      );
    }

    // Soft delete by updating status
    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        status: CourseStatus.REJECTED, // Using REJECTED as soft delete indicator
      },
    });

    // Notify teacher with email
    await this.notificationsService.createNotification({
      userId: course.teacher.userId,
      title: 'Course Deleted',
      message: `Your course "${course.title}" has been deleted by an administrator.`,
      type: 'COURSE',
      data: { courseId, courseTitle: course.title },
      sendEmail: true,
    });

    console.log(`Admin ${adminId} DELETED course ${courseId}`);

    return {
      id: updatedCourse.id,
      title: updatedCourse.title,
      status: updatedCourse.status,
      deletedAt: new Date(),
    };
  }

  // ==================== COURSE APPROVAL / REJECTION ====================

  async approveCourse(courseId: string, notes: string, adminId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        teacher: {
          include: { user: true },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.status !== CourseStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Only courses pending review can be approved',
      );
    }

    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        status: CourseStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });

    // Notify teacher with email
    const message = notes
      ? `Your course "${course.title}" has been approved and is now published. Admin notes: ${notes}`
      : `Your course "${course.title}" has been approved and is now published.`;

    await this.notificationsService.createNotification({
      userId: course.teacher.userId,
      title: 'Course Approved!',
      message,
      type: 'COURSE',
      data: { courseId, courseTitle: course.title, notes },
      sendEmail: true,
    });

    console.log(`Admin ${adminId} APPROVED course ${courseId}`);

    return {
      id: updatedCourse.id,
      title: updatedCourse.title,
      status: updatedCourse.status,
      updatedAt: updatedCourse.updatedAt,
    };
  }

  async rejectCourse(courseId: string, notes: string, adminId: string) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        teacher: {
          include: { user: true },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.status !== CourseStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Only courses pending review can be rejected',
      );
    }

    const updatedCourse = await this.prisma.course.update({
      where: { id: courseId },
      data: {
        status: CourseStatus.REJECTED,
      },
    });

    // Notify teacher with email
    const message = notes
      ? `Your course "${course.title}" has been rejected. Reason: ${notes}`
      : `Your course "${course.title}" has been rejected. Please review and resubmit.`;

    await this.notificationsService.createNotification({
      userId: course.teacher.userId,
      title: 'Course Rejected',
      message,
      type: 'COURSE',
      data: { courseId, courseTitle: course.title, notes },
      sendEmail: true,
    });

    console.log(`Admin ${adminId} REJECTED course ${courseId}`);

    return {
      id: updatedCourse.id,
      title: updatedCourse.title,
      status: updatedCourse.status,
      updatedAt: updatedCourse.updatedAt,
    };
  }
}
