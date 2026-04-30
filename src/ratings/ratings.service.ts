import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRatingDto } from './dto/create-rating.dto';
import { GetRatingsDto, SortRating } from './dto/get-ratings.dto';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { NotificationsService } from 'src/notifications/notifications.service';
import { FileService } from '../file/file.service';

@Injectable()
export class RatingsService {
  private readonly logger = new Logger(RatingsService.name);
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private readonly fileService: FileService,
  ) {}

  async getMyRating(userId: string, courseId: string) {
    const rating = await this.prisma.rating.findFirst({
      where: {
        courseId,
        studentId: userId,
      },
    });

    if (!rating) {
      throw new NotFoundException('Rating not found');
    }

    return rating;
  }

  async createRating(userId: string, courseId: string, dto: CreateRatingDto) {
    const { rating, comment } = dto;

    // Check if course exists
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Check enrollment and progress
    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId,
        },
      },
      include: {
        student: true,
      },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    // Validate progress (at least 25%)
    if (enrollment.progress < 25) {
      throw new ForbiddenException(
        'You must complete at least 25% of the course to rate it',
      );
    }

    // Check for duplicate rating
    const existingRating = await this.prisma.rating.findUnique({
      where: {
        courseId_studentId: {
          courseId,
          studentId: userId,
        },
      },
    });

    if (existingRating) {
      throw new ConflictException('You have already rated this course');
    }

    // Mark as verified if course is completed
    const isVerified = enrollment.progress >= 100;

    // Create the rating
    const createdRating = await this.prisma.rating.create({
      data: {
        courseId,
        studentId: userId,
        ratingValue: rating,
        comment,
        isVerified,
      },
      include: {
        student: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    // Update course average rating
    await this.updateCourseRating(courseId);

    return {
      id: createdRating.id,
      rating: createdRating.ratingValue,
      comment: createdRating.comment,
      isVerified: createdRating.isVerified,
      createdAt: createdRating.createdAt,
      student: {
        name: `${createdRating.student.firstName} ${createdRating.student.lastName}`,
        progress: enrollment.progress,
      },
    };
  }

  async getCourseRatings(courseId: string, dto: GetRatingsDto) {
    const { page = 1, limit = 10, sort = SortRating.NEWEST } = dto;
    const skip = (page - 1) * limit;

    // Check if course exists
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { totalRating: true, totalReviews: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Determine sorting
    let orderBy: any = { createdAt: 'desc' };
    if (sort === SortRating.HIGHEST) {
      orderBy = { ratingValue: 'desc' };
    } else if (sort === SortRating.LOWEST) {
      orderBy = { ratingValue: 'asc' };
    }

    // Fetch ratings and count
    const [ratings, total] = await Promise.all([
      this.prisma.rating.findMany({
        where: { courseId },
        skip,
        take: limit,
        orderBy,
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
        },
      }),
      this.prisma.rating.count({ where: { courseId } }),
    ]);

    // Calculate distribution
    const distributionGroups = await this.prisma.rating.groupBy({
      by: ['ratingValue'],
      where: { courseId },
      _count: {
        ratingValue: true,
      },
    });

    const distribution = {
      '5': 0,
      '4': 0,
      '3': 0,
      '2': 0,
      '1': 0,
    };

    distributionGroups.forEach((group) => {
      distribution[group.ratingValue.toString()] = group._count.ratingValue;
    });

    return {
      averageRating: Number(course.totalRating.toFixed(1)),
      totalRatings: total,
      distribution,
      ratings: ratings.map((rating) => ({
        id: rating.id,
        rating: rating.ratingValue,
        comment: rating.comment,
        isVerified: rating.isVerified,
        createdAt: rating.createdAt,
        student: {
          name: `${rating.student.firstName} ${rating.student.lastName}`,
          avatarUrl: this.fileService.resolveUrl(rating.student.avatarUrl),
        },
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateRating(
    ratingId: string,
    userId: string,
    updateRatingDto: UpdateRatingDto,
  ) {
    const { rating, comment } = updateRatingDto;

    const existingRating = await this.prisma.rating.findUnique({
      where: { id: ratingId },
    });

    if (!existingRating) {
      throw new NotFoundException('Rating not found');
    }

    if (existingRating.studentId !== userId) {
      throw new ForbiddenException(
        'You are not authorized to update this rating',
      );
    }

    const updatedRating = await this.prisma.rating.update({
      where: { id: ratingId },
      data: {
        ratingValue: rating,
        comment,
      },
    });

    await this.updateCourseRating(existingRating.courseId);

    return {
      id: updatedRating.id,
      rating: updatedRating.ratingValue,
      comment: updatedRating.comment,
      updatedAt: updatedRating.updatedAt,
    };
  }

  async deleteRating(ratingId: string, userId: string) {
    const existingRating = await this.prisma.rating.findUnique({
      where: { id: ratingId },
    });

    if (!existingRating) {
      throw new NotFoundException('Rating not found');
    }

    if (existingRating.studentId !== userId) {
      throw new ForbiddenException(
        'You are not authorized to delete this rating',
      );
    }

    await this.prisma.rating.delete({
      where: { id: ratingId },
    });

    await this.updateCourseRating(existingRating.courseId);
  }

  private async updateCourseRating(courseId: string) {
    // Calculate new average
    const aggregate = await this.prisma.rating.aggregate({
      where: { courseId },
      _avg: {
        ratingValue: true,
      },
      _count: {
        ratingValue: true,
      },
    });

    const averageRating = aggregate._avg.ratingValue || 0;
    const totalReviews = aggregate._count.ratingValue || 0;

    // Update course
    await this.prisma.course.update({
      where: { id: courseId },
      data: {
        totalRating: averageRating,
        totalReviews: totalReviews, // Ensure totalReviews is part of your schema if you added it
      },
    });
  }
}
