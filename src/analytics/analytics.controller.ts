/* eslint-disable prettier/prettier */
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../../generated/prisma/enums';
import { CourseAnalyticsQueryDto } from './dto/course-analytics.dto';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('courses/:courseId/analytics')
  @ApiOperation({ summary: 'Get detailed analytics for a specific course' })
  @ApiQuery({
    name: 'timeRange',
    required: false,
    enum: ['7days', '30days', '90days', 'year', 'all'],
  })
  @ApiQuery({ name: 'startDate', required: false, type: String })
  @ApiQuery({ name: 'endDate', required: false, type: String })
  async getCourseAnalytics(
    @Param('courseId') courseId: string,
    @GetUser('id') userId: string,
    @GetUser('role') userRole: UserRole,
    @Query() query: CourseAnalyticsQueryDto,
  ) {
    return this.analyticsService.getCourseAnalytics(
      courseId,
      userId,
      userRole,
      query.timeRange,
      query.startDate,
      query.endDate,
    );
  }

  @Get('teachers/analytics')
  @ApiOperation({ summary: 'Get teacher dashboard analytics' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    type: String,
    description: 'Start date (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    type: String,
    description: 'End date (YYYY-MM-DD)',
  })
  async getTeacherAnalytics(
    @GetUser('id') userId: string,
    @GetUser('role') userRole: UserRole,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const dateRange = this.buildDateRange(startDate, endDate);
    return this.analyticsService.getTeacherAnalytics(userId, dateRange);
  }

  @Get('admin/analytics')
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Get admin platform-wide analytics' })
  @ApiQuery({
    name: 'startDate',
    required: false,
    type: String,
    description: 'Start date (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    type: String,
    description: 'End date (YYYY-MM-DD)',
  })
  async getAdminAnalytics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const dateRange = this.buildDateRange(startDate, endDate);
    return this.analyticsService.getAdminAnalytics(dateRange);
  }

  private buildDateRange(
    startDate?: string,
    endDate?: string,
  ): { startDate?: Date; endDate?: Date } | undefined {
    if (!startDate && !endDate) {
      return undefined;
    }

    const dateRange: { startDate?: Date; endDate?: Date } = {};

    if (startDate) {
      dateRange.startDate = new Date(startDate);
      dateRange.startDate.setHours(0, 0, 0, 0);
    }

    if (endDate) {
      dateRange.endDate = new Date(endDate);
      dateRange.endDate.setHours(23, 59, 59, 999);
    }

    return dateRange;
  }
}
