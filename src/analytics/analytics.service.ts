/* eslint-disable prettier/prettier */
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../../generated/prisma/enums';
import { CourseAnalyticsResponse } from './dto/course-analytics.dto';
import {
  formatDateKey,
  getDateRangeFromTimeRange,
} from './helpers/date-range.helper';

type TimeGroup = 'daily' | 'weekly' | 'monthly' | 'yearly';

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

  private calculateGrowthRate(current: number, previous: number) {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(2));
  }

  private getDateKey(date: Date, groupBy: TimeGroup): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    switch (groupBy) {
      case 'daily':
        return `${year}-${month}-${day}`;

      case 'weekly': {
        const tempDate = new Date(
          Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
        );

        // Set to nearest Thursday (ISO week rule)
        tempDate.setUTCDate(
          tempDate.getUTCDate() + 4 - (tempDate.getUTCDay() || 7),
        );

        const yearStart = new Date(Date.UTC(tempDate.getUTCFullYear(), 0, 1));

        const weekNumber = Math.ceil(
          ((tempDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
        );

        return `${tempDate.getUTCFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
      }
      case 'monthly':
        return `${year}-${month}`;

      case 'yearly':
        return `${year}`;

      default:
        return `${year}-${month}-${day}`;
    }
  }

  private getRelativeTimeString(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();

    if (diffMs <= 0) return 'just now';

    const minuteMs = 60 * 1000;
    const hourMs = 60 * minuteMs;
    const dayMs = 24 * hourMs;
    const weekMs = 7 * dayMs;
    const monthMs = 30 * dayMs;
    const yearMs = 365 * dayMs;

    const years = Math.floor(diffMs / yearMs);
    if (years > 0) return `${years} year${years > 1 ? 's' : ''} ago`;

    const months = Math.floor(diffMs / monthMs);
    if (months > 0) return `${months} month${months > 1 ? 's' : ''} ago`;

    const weeks = Math.floor(diffMs / weekMs);
    if (weeks > 0) return `${weeks} week${weeks > 1 ? 's' : ''} ago`;

    const days = Math.floor(diffMs / dayMs);
    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;

    const hours = Math.floor(diffMs / hourMs);
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;

    const minutes = Math.floor(diffMs / minuteMs);
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;

    return 'just now';
  }

  async getCourseAnalytics(
    courseId: string,
    userId: string,
    userRole: UserRole,
    timeRange: string = '30days',
    customStartDate?: string,
    customEndDate?: string,
  ): Promise<CourseAnalyticsResponse> {
    /* ---------------------------------- */
    /* 1️⃣ Fetch Course + Authorization   */
    /* ---------------------------------- */

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        teacher: true,
        sections: {
          include: { lessons: true },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    let isTeacher = false;

    if (userRole === UserRole.TEACHER) {
      const teacherProfile = await this.prisma.teacherProfile.findUnique({
        where: { userId },
      });

      isTeacher = !!teacherProfile && teacherProfile.id === course.teacherId;
    }

    const isAdmin = userRole === UserRole.ADMIN;

    if (!isTeacher && !isAdmin) {
      throw new ForbiddenException(
        'You do not have access to this course analytics',
      );
    }

    /* ---------------------------------- */
    /* 2️⃣ Date Ranges                    */
    /* ---------------------------------- */

    const { startDate, endDate, previousStartDate, previousEndDate } =
      getDateRangeFromTimeRange(timeRange, customStartDate, customEndDate);

    /* ---------------------------------- */
    /* 3️⃣ Fetch Aggregated Data          */
    /* ---------------------------------- */

    const [currentEnrollments, previousEnrollments, ratings, progress] =
      await Promise.all([
        this.prisma.enrollment.findMany({
          where: {
            courseId,
            createdAt: { gte: startDate, lte: endDate },
          },
          include: { payment: true },
        }),

        this.prisma.enrollment.findMany({
          where: {
            courseId,
            createdAt: { gte: previousStartDate, lt: previousEndDate },
          },
          include: { payment: true },
        }),

        // ALL ratings for accurate stats
        this.prisma.rating.findMany({
          where: { courseId },
          include: {
            student: {
              select: {
                firstName: true,
                lastName: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),

        this.prisma.lessonProgress.findMany({
          where: {
            lesson: { section: { courseId } },
          },
          include: {
            enrollment: {
              select: { studentId: true },
            },
          },
        }),
      ]);

    /* ---------------------------------- */
    /* 4️⃣ Current Period Calculations    */
    /* ---------------------------------- */

    let totalRevenue = 0;
    const enrollmentTrendMap = new Map<string, number>();
    const revenueTrendMap = new Map<string, number>();

    for (const enrollment of currentEnrollments) {
      const dateKey = formatDateKey(enrollment.createdAt);

      enrollmentTrendMap.set(
        dateKey,
        (enrollmentTrendMap.get(dateKey) || 0) + 1,
      );

      if (enrollment.payment?.status === 'COMPLETED') {
        const earning = enrollment.payment.teacherEarning ?? 0;

        totalRevenue += earning;

        revenueTrendMap.set(
          dateKey,
          (revenueTrendMap.get(dateKey) || 0) + earning,
        );
      }
    }

    /* ---------------------------------- */
    /* 5️⃣ Previous Period Calculations   */
    /* ---------------------------------- */

    let previousRevenue = 0;

    for (const enrollment of previousEnrollments) {
      if (enrollment.payment?.status === 'COMPLETED') {
        previousRevenue += enrollment.payment.teacherEarning ?? 0;
      }
    }

    /* ---------------------------------- */
    /* 6️⃣ Completion Rate                */
    /* ---------------------------------- */

    const totalLessons = course.sections.reduce(
      (sum, section) => sum + section.lessons.length,
      0,
    );

    const studentCompletedMap = new Map<string, number>();

    for (const p of progress) {
      if (p.status === 'COMPLETED') {
        studentCompletedMap.set(
          p.enrollment.studentId,
          (studentCompletedMap.get(p.enrollment.studentId) || 0) + 1,
        );
      }
    }

    const uniqueStudents = new Set(progress.map((p) => p.enrollment.studentId));

    let completionRate = 0;

    if (uniqueStudents.size > 0 && totalLessons > 0) {
      const totalPossible = uniqueStudents.size * totalLessons;
      const actualCompleted = Array.from(studentCompletedMap.values()).reduce(
        (sum, count) => sum + count,
        0,
      );

      completionRate = Math.round((actualCompleted / totalPossible) * 100);
    }

    /* ---------------------------------- */
    /* 7️⃣ Ratings Stats                  */
    /* ---------------------------------- */

    const totalReviews = ratings.length;

    const averageRating =
      totalReviews > 0
        ? Number(
            (
              ratings.reduce((sum, r) => sum + r.ratingValue, 0) / totalReviews
            ).toFixed(1),
          )
        : 0;

    const ratingsDistribution = [5, 4, 3, 2, 1].map((rating) => {
      const count = ratings.filter((r) => r.ratingValue === rating).length;
      return {
        rating,
        count,
        percentage:
          totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0,
      };
    });

    const recentReviews = ratings.slice(0, 5).map((r) => ({
      id: r.id,
      studentName:
        `${r.student.firstName || ''} ${r.student.lastName || ''}`.trim(),
      studentAvatar: r.student.avatarUrl || undefined,
      rating: r.ratingValue,
      comment: r.comment || '',
      date: this.getRelativeTimeString(r.createdAt),
    }));

    /* ---------------------------------- */
    /* 8️⃣ Growth Rates                   */
    /* ---------------------------------- */

    const enrollmentGrowthRate = this.calculateGrowthRate(
      currentEnrollments.length,
      previousEnrollments.length,
    );

    const revenueGrowthRate = this.calculateGrowthRate(
      totalRevenue,
      previousRevenue,
    );

    /* ---------------------------------- */
    /* 9️⃣ Format Trends                  */
    /* ---------------------------------- */

    const enrollmentTrend = Array.from(enrollmentTrendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const revenueTrend = Array.from(revenueTrendMap.entries())
      .map(([date, revenue]) => ({
        date,
        revenue: Number(revenue.toFixed(2)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    /* ---------------------------------- */
    /* 🔟 Return Final Response           */
    /* ---------------------------------- */

    return {
      success: true,
      data: {
        course: {
          id: course.id,
          title: course.title,
          status: course.status,
          createdAt: course.createdAt,
          updatedAt: course.updatedAt,
          price: course.price,
        },
        stats: {
          totalEnrollments: currentEnrollments.length,
          averageRating,
          totalRevenue: Number(totalRevenue.toFixed(2)),
          totalLessons,
          completedLessons: Array.from(studentCompletedMap.values()).reduce(
            (sum, count) => sum + count,
            0,
          ),
          completionRate,
          totalReviews,
        },
        comparison: {
          enrollmentGrowthRate,
          revenueGrowthRate,
          previousPeriodEnrollments: previousEnrollments.length,
          previousPeriodRevenue: Number(previousRevenue.toFixed(2)),
        },
        enrollmentTrend,
        revenueTrend,
        ratingsDistribution,
        recentReviews,
        timeRange: customStartDate && customEndDate ? 'custom' : timeRange,
      },
    };
  }

  async getTeacherAnalytics(
    userId: string,
    dateRange?: DateRange,
    groupBy: TimeGroup = 'daily',
  ) {
    const teacher = await this.prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (!teacher) {
      throw new ForbiddenException('Teacher profile not found');
    }

    const courseWhere: any = {
      teacherId: teacher.id,
    };

    if (dateRange?.startDate || dateRange?.endDate) {
      courseWhere.createdAt = {};

      if (dateRange.startDate) {
        courseWhere.createdAt.gte = dateRange.startDate;
      }

      if (dateRange.endDate) {
        courseWhere.createdAt.lte = dateRange.endDate;
      }
    }

    const courses = await this.prisma.course.findMany({
      where: courseWhere,
      include: {
        enrollments: {
          include: { payment: true },
        },
        ratings: true,
      },
    });

    let totalRevenue = 0;
    let totalEnrollments = 0;
    const uniqueStudents = new Set<string>();

    const enrollmentTrendMap = new Map<string, number>();
    const revenueTrendMap = new Map<string, number>();

    let previousPeriodRevenue = 0;
    let previousPeriodEnrollments = 0;

    // ✅ Previous period calculation
    if (dateRange?.startDate && dateRange?.endDate) {
      const periodDuration =
        dateRange.endDate.getTime() - dateRange.startDate.getTime();

      const previousStart = new Date(
        dateRange.startDate.getTime() - periodDuration,
      );

      const previousEnd = new Date(dateRange.startDate);

      const previousEnrollmentsData = await this.prisma.enrollment.findMany({
        where: {
          course: { teacherId: teacher.id },
          createdAt: {
            gte: previousStart,
            lt: previousEnd,
          },
        },
        include: { payment: true },
      });

      for (const enrollment of previousEnrollmentsData) {
        previousPeriodEnrollments++;

        if (enrollment.payment?.status === 'COMPLETED') {
          previousPeriodRevenue += enrollment.payment.teacherEarning ?? 0;
        }
      }
    }

    const courseStats: TeacherCourseStat[] = [];

    for (const course of courses) {
      let courseRevenue = 0;
      let courseEnrollments = 0;

      for (const enrollment of course.enrollments) {
        const createdAt = enrollment.createdAt;

        // ✅ Date filtering on enrollments
        if (
          (dateRange?.startDate && createdAt < dateRange.startDate) ||
          (dateRange?.endDate && createdAt > dateRange.endDate)
        ) {
          continue;
        }

        courseEnrollments++;
        uniqueStudents.add(enrollment.studentId);

        const dateKey = this.getDateKey(createdAt, groupBy);

        enrollmentTrendMap.set(
          dateKey,
          (enrollmentTrendMap.get(dateKey) || 0) + 1,
        );

        if (enrollment.payment?.status === 'COMPLETED') {
          const earning = enrollment.payment.teacherEarning ?? 0;

          courseRevenue += earning;

          revenueTrendMap.set(
            dateKey,
            (revenueTrendMap.get(dateKey) || 0) + earning,
          );
        }
      }

      totalRevenue += courseRevenue;
      totalEnrollments += courseEnrollments;

      const ratingCount = course.ratings.length;

      const avgRating = ratingCount
        ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
          ratingCount
        : 0;

      courseStats.push({
        courseId: course.id,
        title: course.title,
        enrollments: courseEnrollments,
        revenue: Number(courseRevenue.toFixed(2)),
        rating: Number(avgRating.toFixed(1)),
      });
    }

    // ✅ Growth Rate (Safe)
    const revenueGrowthRate = this.calculateGrowthRate(
      totalRevenue,
      previousPeriodRevenue,
    );

    const enrollmentGrowthRate = this.calculateGrowthRate(
      totalEnrollments,
      previousPeriodEnrollments,
    );

    const allRatings = courses.flatMap((c) => c.ratings);

    const averageRating =
      allRatings.length > 0
        ? allRatings.reduce((sum, r) => sum + r.ratingValue, 0) /
          allRatings.length
        : 0;

    const enrollmentTrend = Array.from(enrollmentTrendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const revenueTrend = Array.from(revenueTrendMap.entries())
      .map(([date, revenue]) => ({
        date,
        revenue: Number(revenue.toFixed(2)),
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
      success: true,
      data: {
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalEnrollments,
        totalStudents: uniqueStudents.size,
        averageRating: Number(averageRating.toFixed(1)),

        comparison: {
          previousPeriodRevenue: Number(previousPeriodRevenue.toFixed(2)),
          previousPeriodEnrollments,
          revenueGrowthRate,
          enrollmentGrowthRate,
        },

        courseStats: courseStats.sort((a, b) => b.enrollments - a.enrollments),
        enrollmentTrend,
        revenueTrend,
      },
    };
  }

  async getAdminAnalytics(dateRange?: DateRange, groupBy: TimeGroup = 'daily') {
    const courses = await this.prisma.course.findMany({
      include: {
        enrollments: { include: { payment: true } },
        ratings: true,
        teacher: { include: { user: true } },
      },
    });

    const teachers = await this.prisma.teacherProfile.findMany({
      include: { user: true },
    });
    const studentsCount = await this.prisma.user.count({
      where: { role: UserRole.STUDENT },
    });

    let totalRevenue = 0;
    let totalTeacherEarnings = 0;
    let totalPlatformFees = 0;
    let totalEnrollments = 0;
    const uniqueStudents = new Set<string>();
    const courseStats: AdminCourseStat[] = [];
    const enrollmentTrendMap = new Map<string, number>();
    const revenueTrendMap = new Map<string, number>();
    const teacherStatsMap = new Map<
      string,
      { name: string; revenue: number; enrollments: number }
    >();

    // In your getAdminAnalytics method
    let previousPeriodRevenue = 0;
    let previousPeriodEnrollments = 0;
    let previousPeriodPlatformFees = 0;
    let previousPeriodTeacherEarnings = 0;
    let previousPeriodTeachers = 0;

    if (dateRange?.startDate && dateRange?.endDate) {
      const periodDuration =
        dateRange.endDate.getTime() - dateRange.startDate.getTime();

      const previousStart = new Date(
        dateRange.startDate.getTime() - periodDuration,
      );
      const previousEnd = dateRange.startDate;

      // Get all enrollments from previous period
      const previousEnrollments = await this.prisma.enrollment.findMany({
        where: {
          createdAt: {
            gte: previousStart,
            lt: previousEnd,
          },
        },
        include: {
          payment: true,
          course: {
            include: {
              teacher: {
                include: {
                  user: true,
                },
              },
            },
          },
        },
      });

      // Use a Map to track unique teachers in previous period
      const previousTeachersMap = new Map<
        string,
        {
          name: string;
          revenue: number;
          enrollments: number;
        }
      >();

      for (const enrollment of previousEnrollments) {
        previousPeriodEnrollments++;

        if (enrollment.payment?.status === 'COMPLETED') {
          const amount = enrollment.payment.amount || 0;
          const teacherEarning = enrollment.payment.teacherEarning || 0;
          const platformFee = enrollment.payment.platformFee || 0;

          previousPeriodRevenue += amount;
          previousPeriodTeacherEarnings += teacherEarning;
          previousPeriodPlatformFees += platformFee;

          // Track teacher stats for previous period
          if (enrollment.course?.teacher) {
            const teacherId = enrollment.course.teacherId;
            const existing = previousTeachersMap.get(teacherId);

            if (existing) {
              existing.revenue += teacherEarning;
              existing.enrollments++;
            } else {
              previousTeachersMap.set(teacherId, {
                name: `${enrollment.course.teacher.user?.firstName || ''} ${enrollment.course.teacher.user?.lastName || ''}`.trim(),
                revenue: teacherEarning,
                enrollments: 1,
              });
            }
          }
        }
      }
      previousPeriodTeachers = previousTeachersMap.size;
    }
    for (const course of courses) {
      let courseRevenue = 0;
      let courseEnrollments = 0;

      for (const enrollment of course.enrollments) {
        if (dateRange?.startDate && enrollment.createdAt < dateRange.startDate)
          continue;
        if (dateRange?.endDate && enrollment.createdAt > dateRange.endDate)
          continue;

        courseEnrollments++;
        totalEnrollments++;
        uniqueStudents.add(enrollment.studentId);

        if (enrollment.payment?.status === 'COMPLETED') {
          const teacherEarning = enrollment.payment.teacherEarning || 0;
          const amount = enrollment.payment.amount || 0;
          const platformFee = enrollment.payment.platformFee || 0;

          courseRevenue += amount;
          totalRevenue += amount;
          totalTeacherEarnings += teacherEarning;
          totalPlatformFees += platformFee;

          // Track teacher stats
          const existing = teacherStatsMap.get(course.teacherId);
          if (existing) {
            existing.revenue += teacherEarning;
            existing.enrollments++;
          } else {
            teacherStatsMap.set(course.teacherId, {
              name: `${course.teacher.user.firstName} ${course.teacher.user.lastName}`,
              revenue: teacherEarning,
              enrollments: 1,
            });
          }
        }

        // Track trends
        const dateKey = this.getDateKey(enrollment.createdAt, groupBy);
        enrollmentTrendMap.set(
          dateKey,
          (enrollmentTrendMap.get(dateKey) || 0) + 1,
        );
        revenueTrendMap.set(
          dateKey,
          (revenueTrendMap.get(dateKey) || 0) +
            (enrollment.payment?.amount || 0),
        );
      }

      // Average rating
      const avgRating =
        course.ratings.length > 0
          ? course.ratings.reduce((sum, r) => sum + r.ratingValue, 0) /
            course.ratings.length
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

    // Compute trends and top stats
    const enrollmentTrend = Array.from(enrollmentTrendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const revenueTrend = Array.from(revenueTrendMap.entries())
      .map(([date, revenue]) => ({ date, revenue: Number(revenue.toFixed(2)) }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const topTeachers = Array.from(teacherStatsMap.entries())
      .map(([id, stats]) => ({ teacherId: id, ...stats }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
    const popularCourses = courseStats
      .sort((a, b) => b.enrollments - a.enrollments)
      .slice(0, 10);

    const allRatings = courses.flatMap((c) => c.ratings);
    const averageRating =
      allRatings.length > 0
        ? allRatings.reduce((sum, r) => sum + r.ratingValue, 0) /
          allRatings.length
        : 0;

    // Calculate growth rates
    const revenueGrowthRate = this.calculateGrowthRate(
      totalRevenue,
      previousPeriodRevenue,
    );

    const enrollmentGrowthRate = this.calculateGrowthRate(
      totalEnrollments,
      previousPeriodEnrollments,
    );

    const platformFeesGrowthRate = this.calculateGrowthRate(
      totalPlatformFees,
      previousPeriodPlatformFees,
    );

    const teachersGrowthRate = this.calculateGrowthRate(
      teachers.length, // current period teachers
      previousPeriodTeachers, // previous period teachers
    );
    const teacherEarningsGrowthRate = this.calculateGrowthRate(
      totalTeacherEarnings,
      previousPeriodTeacherEarnings,
    );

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
          comparison: {
            previousPeriodRevenue: Number(previousPeriodRevenue.toFixed(2)),
            previousPeriodEnrollments,
            previousPeriodPlatformFees: Number(
              previousPeriodPlatformFees.toFixed(2),
            ),
            previousPeriodTeachers,
            previousPeriodTeacherEarnings,

            revenueGrowthRate,
            enrollmentGrowthRate,
            platformFeesGrowthRate,
            teachersGrowthRate,
            teacherEarningsGrowthRate,
          },
        },
        popularCourses,
        topTeachers,
        enrollmentTrend,
        revenueTrend,
      },
    };
  }

  async getPlatformStatistics() {
    const [
      professionalsUpskilled,
      industryCertifications,
      expertInstructors,
      activeStudents,
    ] = await Promise.all([
      this.prisma.enrollment.count(),
      this.prisma.certificate.count(),
      this.prisma.teacherProfile.count({
        where: { status: 'APPROVED' },
      }),
      this.prisma.user.count({
        where: { role: 'STUDENT' },
      }),
    ]);

    return {
      professionalsUpskilled,
      industryCertifications,
      expertInstructors,
      activeStudents,
    };
  }
}
