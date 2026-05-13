import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import 'multer';
import { PrismaService } from '../prisma/prisma.service';
import { FileService } from '../file/file.service';
import { FileType } from '../file/multer.config';
import { CreateTeacherApplicationDto } from './dto/create-teacher-application.dto';
import { GetTeacherCoursesDto } from './dto/get-teacher-courses.dto';
import { UpdateTeacherProfileDto } from './dto/update-teacher-profile.dto';
import { Prisma, User } from '../../generated/prisma/client';
import { PaymentStatus } from '../../generated/prisma/enums';

@Injectable()
export class TeachersService {
  constructor(
    private prisma: PrismaService,
    private readonly fileService: FileService,
  ) {}

  async getTeacherProfile(id: string) {
    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { id },
      include: {
        user: true,
        courses: {
          where: { status: 'PUBLISHED' },
          include: {
            category: true,
          },
        },
      },
    });

    if (!teacherProfile) {
      throw new NotFoundException('Teacher not found');
    }

    const activeCourses = teacherProfile.courses.length;
    const totalStudents = teacherProfile.courses.reduce(
      (sum, course) => sum + course.totalEnrollments,
      0,
    );
    const totalReviews = teacherProfile.courses.reduce(
      (sum, course) => sum + course.totalReviews,
      0,
    );

    const totalRatingsSum = teacherProfile.courses.reduce(
      (sum, course) => sum + course.totalRating * course.totalReviews,
      0,
    );
    const averageRating =
      totalReviews > 0 ? (totalRatingsSum / totalReviews).toFixed(1) : 0;

    const formattedCourses = teacherProfile.courses.map((course) => ({
      id: course.id,
      title: course.title,
      thumbnail: this.fileService.resolveUrl(course.thumbnailUrl) || '',
      category: course.category?.name || 'Uncategorized',
      rating: course.totalRating,
      reviewsCount: course.totalReviews,
      studentsCount: course.totalEnrollments,
      price: course.discountPrice != null ? course.discountPrice : course.price,
      originalPrice: course.discountPrice != null ? course.price : undefined,
      isPopular: course.totalEnrollments >= 100,
      isTopRated: course.totalRating >= 4.5,
    }));

    return {
      success: true,
      data: {
        id: teacherProfile.id,
        name: `${teacherProfile.user.firstName} ${teacherProfile.user.lastName}`.trim(),
        title: teacherProfile.headline || 'Instructor',
        avatar:
          this.fileService.resolveUrl(teacherProfile.user.avatarUrl) ||
          'https://i.pravatar.cc/150?u=' + teacherProfile.userId,
        bio: teacherProfile.bio || '',
        stats: {
          totalReviews,
          totalStudents,
          activeCourses,
          averageRating,
        },
        expertise: teacherProfile.expertise || [],
        socialLinks: (teacherProfile.socialLinks as object) || {},
        courses: formattedCourses,
      },
    };
  }

  async updateTeacherProfile(userId: string, dto: UpdateTeacherProfileDto) {
    const teacherProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacherProfile) {
      throw new NotFoundException('Teacher profile not found');
    }

    const updatedProfile = await this.prisma.teacherProfile.update({
      where: { userId },
      data: {
        ...(dto.headline !== undefined && { headline: dto.headline }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.expertise !== undefined && { expertise: dto.expertise }),
        ...(dto.socialLinks !== undefined && { socialLinks: dto.socialLinks }),
      },
    });

    return {
      success: true,
      message: 'Teacher profile updated successfully',
      data: updatedProfile,
    };
  }

  async getTeacherCourses(userId: string, dto: GetTeacherCoursesDto) {
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher profile not found');
    }

    const { status, page = 1, limit = 10 } = dto;

    const where: Prisma.CourseWhereInput = {
      teacherId: teacher.id,
    };

    if (status) {
      where.status = status;
    }

    const skip = (page - 1) * limit;

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          enrollments: {
            where: {
              payment: {
                status: PaymentStatus.COMPLETED,
              },
            },
            select: {
              payment: {
                select: { teacherEarning: true },
              },
            },
          },
        },
      }),
      this.prisma.course.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      success: true,
      data: {
        courses: courses.map((course) => {
          const revenue = course.enrollments.reduce((sum, enrollment) => {
            return sum + (enrollment.payment?.teacherEarning ?? 0);
          }, 0);

          return {
            id: course.id,
            title: course.title,
            status: course.status,
            enrollments: course.totalEnrollments,
            rating: course.totalRating,
            revenue,
            createdAt: course.createdAt,
          };
        }),
        pagination: {
          total,
          page,
          limit,
          totalPages,
        },
      },
    };
  }

  async applyForTeacher(
    user: User,
    dto: CreateTeacherApplicationDto,
    document: Express.Multer.File,
  ) {
    if (!document) {
      throw new BadRequestException('Verification document is required');
    }

    // 1. Check if user already has a teacher profile
    const existingProfile = await this.prisma.teacherProfile.findUnique({
      where: { userId: user.id },
    });

    if (existingProfile && existingProfile.status !== 'REJECTED') {
      throw new ConflictException(
        'User already has a teacher profile application in progress or approved',
      );
    }

    // 2. Save File via FileService
    const documentUrl = await this.fileService.uploadFile(
      document,
      FileType.VERIFICATION,
    );
    if (!documentUrl)
      throw new BadRequestException('Failed to upload verification document');

    // 3. Create or update Profile and add Verification in a transaction
    const result = await this.prisma.$transaction(async (prisma) => {
      // Create or update the profile
      const teacherProfile = existingProfile
        ? await prisma.teacherProfile.update({
            where: { id: existingProfile.id },
            data: {
              headline: dto.headline,
              bio: dto.bio,
              expertise: dto.expertise,
              status: 'PENDING',
            },
          })
        : await prisma.teacherProfile.create({
            data: {
              userId: user.id,
              headline: dto.headline,
              bio: dto.bio,
              expertise: dto.expertise,
              status: 'PENDING',
            },
          });

      // Create the verification record linked to the profile
      const verification = await prisma.teacherVerification.create({
        data: {
          teacherId: teacherProfile.id,
          documentUrl: documentUrl,
          documentType: dto.documentType,
          status: 'PENDING',
        },
      });

      return { teacherProfile, verification };
    });

    return {
      success: true,
      message: 'Teacher application submitted successfully',
      data: result,
    };
  }
}
