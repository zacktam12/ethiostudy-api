/* eslint-disable prettier/prettier */
// src/analytics/dto/course-analytics.dto.ts
import { IsOptional, IsIn, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CourseAnalyticsQueryDto {
  @ApiProperty({
    required: false,
    enum: ['7days', '30days', '90days', 'year', 'all'],
  })
  @IsOptional()
  @IsIn(['7days', '30days', '90days', 'year', 'all'])
  timeRange?: string;

  @ApiProperty({ required: false, example: '2024-01-01' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ required: false, example: '2024-02-01' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

// Response types
export interface CourseAnalyticsResponse {
  success: boolean;
  data: {
    course: {
      id: string;
      title: string;
      status: string;
      createdAt: Date;
      updatedAt: Date;
      price: number;
    };
    stats: {
      totalEnrollments: number;
      averageRating: number;
      totalRevenue: number;
      totalLessons: number;
      completedLessons: number;
      completionRate: number;
      totalReviews: number;
    };
    comparison: {
      enrollmentGrowthRate: number;
      revenueGrowthRate: number;
      previousPeriodEnrollments: number;
      previousPeriodRevenue: number;
    };
    enrollmentTrend: Array<{ date: string; count: number }>;
    revenueTrend: Array<{ date: string; revenue: number }>;
    ratingsDistribution: Array<{
      rating: number;
      count: number;
      percentage: number;
    }>;
    recentReviews: Array<{
      id: string;
      studentName: string;
      studentAvatar?: string;
      rating: number;
      comment: string;
      date: string;
    }>;
    timeRange: string;
  };
}
