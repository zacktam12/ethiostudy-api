import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../../generated/prisma/enums';

interface DateRange {
  startDate?: Date;
  endDate?: Date;
}

export interface TeacherCourseStat {
  courseId: string;
  title: string;
  enrollments: number;
  revenue: number;
  rating: number;
}

export interface AdminCourseStat {
  courseId: string;
  title: string;
  teacher: string;
  enrollments: number;
  revenue: number;
  rating: number;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTeacherAnalytics(userId: string, dateRange?: DateRange) {
    // Get teacher profile
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new ForbiddenException('Teacher profile not found');
    }

    const whereClause: any = {
      teacherId: teacher.id,
    };

    // Add date filtering for courses created within range
    if (dateRange?.startDate || dateRange?.endDate) {
      whereClause.createdAt = {};
      if (dateRange.startDate) {
        whereClause.createdAt.gte = dateRange.startDate;
      }
      if (dateRange.endDate) {
        whereClause.createdAt.lte = dateRange.endDate;
      }
    }

    // Get all teacher's courses with enrollments and payments
    const courses = await this.prisma.course.findMany({
      where: whereClause,
      include: {
        enrollments: {
          include: {
            payment: true,
          },
        },
        ratings: true,
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    });

    // Calculate total revenue
    let totalRevenue = 0;
    let totalEnrollments = 0;
    const uniqueStudents = new Set<string>();
    const courseStats: TeacherCourseStat[] = [];
    const enrollmentTrendMap = new Map<string, number>();

    for (const course of courses) {
      let courseRevenue = 0;
      let courseEnrollments = 0;

      for (const enrollment of course.enrollments) {
        // Filter enrollments by date range if specified
        if (dateRange?.startDate && enrollment.createdAt < dateRange.startDate) {
          continue;
        }
        if (dateRange?.endDate && enrollment.createdAt > dateRange.endDate) {
          continue;
        }

        courseEnrollments++;
        uniqueStudents.add(enrollment.studentId);

        if (enrollment.payment && enrollment.payment.status === 'COMPLETED') {
          courseRevenue += enrollment.payment.teacherEarning || 0;
        }

        // Track enrollment trend
        const dateKey = enrollment.createdAt.toISOString().split('T')[0];
        enrollmentTrendMap.set(dateKey, (enrollmentTrendMap.get(dateKey) || 0) + 1);
      }

      totalRevenue += courseRevenue;
      totalEnrollments += courseEnrollments;

      // Calculate average rating for course
      const avgRating = course.ratings.length > 0
        ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) / course.ratings.length
        : 0;

      courseStats.push({
        courseId: course.id,
        title: course.title,
        enrollments: courseEnrollments,
        revenue: courseRevenue,
        rating: Number(avgRating.toFixed(1)),
      });
    }

    // Calculate overall average rating
    const allRatings = courses.flatMap(c => c.ratings);
    const averageRating = allRatings.length > 0
      ? allRatings.reduce((sum, r) => sum + r.ratingValue, 0) / allRatings.length
      : 0;

    // Convert enrollment trend map to sorted array
    const enrollmentTrend = Array.from(enrollmentTrendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      success: true,
      data: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalEnrollments,
        totalStudents: uniqueStudents.size,
        averageRating: Number(averageRating.toFixed(1)),
        courseStats: courseStats.sort((a, b) => b.enrollments - a.enrollments),
        enrollmentTrend,
      },
    };
  }

  async getAdminAnalytics(dateRange?: DateRange) {
    // Get all courses with enrollments and payments
    const courses = await this.prisma.course.findMany({
      include: {
        enrollments: {
          include: {
            payment: true,
          },
        },
        ratings: true,
        teacher: {
          include: {
            user: true,
          },
        },
      },
    });

    // Get all teachers
    const teachers = await this.prisma.teacherProfile.findMany({
      include: {
        user: true,
      },
    });

    // Get all students
    const students = await this.prisma.user.count({
      where: { role: UserRole.STUDENT },
    });

    let totalRevenue = 0;
    let totalTeacherEarnings = 0;
    let totalPlatformFees = 0;
    let totalEnrollments = 0;
    const uniqueStudents = new Set<string>();
    const courseStats: AdminCourseStat[] = [];
    const enrollmentTrendMap = new Map<string, number>();
    const teacherStatsMap = new Map<string, { name: string; revenue: number; enrollments: number }>();

    for (const course of courses) {
      let courseRevenue = 0;
      let courseEnrollments = 0;

      for (const enrollment of course.enrollments) {
        // Filter by date range
        if (dateRange?.startDate && enrollment.createdAt < dateRange.startDate) {
          continue;
        }
        if (dateRange?.endDate && enrollment.createdAt > dateRange.endDate) {
          continue;
        }

        courseEnrollments++;
        uniqueStudents.add(enrollment.studentId);

        if (enrollment.payment && enrollment.payment.status === 'COMPLETED') {
          courseRevenue += enrollment.payment.amount || 0;
          totalTeacherEarnings += enrollment.payment.teacherEarning || 0;
          totalPlatformFees += enrollment.payment.platformFee || 0;

          // Track teacher stats
          const teacherId = course.teacherId;
          const existing = teacherStatsMap.get(teacherId);
          if (existing) {
            existing.revenue += enrollment.payment.teacherEarning || 0;
            existing.enrollments++;
          } else {
            teacherStatsMap.set(teacherId, {
              name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
              revenue: enrollment.payment.teacherEarning || 0,
              enrollments: 1,
            });
          }
        }

        // Track enrollment trend
        const dateKey = enrollment.createdAt.toISOString().split('T')[0];
        enrollmentTrendMap.set(dateKey, (enrollmentTrendMap.get(dateKey) || 0) + 1);
      }

      totalRevenue += courseRevenue;
      totalEnrollments += courseEnrollments;

      // Calculate average rating
      const avgRating = course.ratings.length > 0
        ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) / course.ratings.length
        : 0;

      courseStats.push({
        courseId: course.id,
        title: course.title,
        teacher: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
        enrollments: courseEnrollments,
        revenue: courseRevenue,
        rating: Number(avgRating.toFixed(1)),
      });
    }

    // Calculate overall average rating
    const allRatings = courses.flatMap(c => c.ratings);
    const averageRating = allRatings.length > 0
      ? allRatings.reduce((sum, r) => sum + r.ratingValue, 0) / allRatings.length
      : 0;

    // Convert enrollment trend map to sorted array
    const enrollmentTrend = Array.from(enrollmentTrendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Get top teachers by revenue
    const topTeachers = Array.from(teacherStatsMap.entries())
      .map(([id, stats]) => ({
        teacherId: id,
        ...stats,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Get popular courses (top 10 by enrollments)
    const popularCourses = courseStats
      .sort((a, b) => b.enrollments - a.enrollments)
      .slice(0, 10);

    return {
      success: true,
      data: {
        platformStats: {
          totalRevenue: Number(totalRevenue.toFixed(2)),
          totalTeacherEarnings: Number(totalTeacherEarnings.toFixed(2)),
          totalPlatformFees: Number(totalPlatformFees.toFixed(2)),
          totalEnrollments,
          totalStudents: uniqueStudents.size,
          totalTeachers: teachers.length,
          totalCourses: courses.length,
          averageRating: Number(averageRating.toFixed(1)),
        },
        popularCourses,
        topTeachers,
        enrollmentTrend,
      },
    };
  }
}
