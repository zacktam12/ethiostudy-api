import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';

import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../../generated/prisma/enums';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { AdminCoursesQueryDto } from './dto/admin-courses-query.dto';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { AdminNotesDto } from './dto/admin-note.dto';
import { CourseStatus } from '../../generated/prisma/enums';
import {
  AdminVerificationListResponseDto,
  AdminCourseListResponseDto,
  AdminVerificationActionResponseDto,
  AdminCourseActionResponseDto,
  AdminVerificationDetailDto,
  AdminUserListResponseDto,
} from './dto/admin-response.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all users with admin access' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number for pagination',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of items per page',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by user name or email',
  })
  @ApiQuery({
    name: 'role',
    required: false,
    enum: UserRole,
    description: 'Filter by user role',
  })
  @ApiQuery({
    name: 'isSuspended',
    required: false,
    type: Boolean,
    description: 'Filter by suspension status',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    description: 'Field to sort by',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({
    status: 200,
    description: 'List of users',
    type: AdminUserListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async getUsers(@Query() query: AdminUsersQueryDto) {
    const result = await this.adminService.getUsers(query);

    return {
      success: true,
      data: result,
    };
  }

  @Post('users/:id/suspend')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Suspend a user account' })
  @ApiParam({ name: 'id', description: 'User ID to suspend' })
  @ApiResponse({ status: 200, description: 'User suspended successfully' })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - User already suspended',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async suspendUser(@Param('id') userId: string) {
    const result = await this.adminService.suspendUser(userId);
    return {
      success: true,
      message: result.message,
    };
  }

  @Post('users/:id/promote-to-admin')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Promote a user to admin role' })
  @ApiParam({ name: 'id', description: 'User ID to promote to admin' })
  @ApiResponse({ status: 200, description: 'User promoted successfully' })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - User is already an admin',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async promoteToAdmin(@Param('id') userId: string) {
    const result = await this.adminService.promoteToAdmin(userId);
    return {
      success: true,
      message: result.message,
    };
  }

  @Post('users/:id/unsuspend')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Unsuspend a user account' })
  @ApiParam({ name: 'id', description: 'User ID to unsuspend' })
  @ApiResponse({ status: 200, description: 'User unsuspended successfully' })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - User is not suspended',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async unsuspendUser(@Param('id') userId: string) {
    const result = await this.adminService.unsuspendUser(userId);
    return {
      success: true,
      message: result.message,
    };
  }

  @Get('teachers/pending')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get pending teacher verifications' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number for pagination',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of items per page',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by teacher name or email',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    description: 'Field to sort by',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({
    status: 200,
    description: 'List of pending teacher verifications',
    type: AdminVerificationListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async getPendingTeacherVerifications(
    @Query() query: PendingVerificationsQueryDto,
  ) {
    const result = await this.adminService.getPendingVerifications(query);

    return {
      success: true,
      data: result,
    };
  }

  @Get('teachers/:verificationId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get a single teacher verification by ID' })
  @ApiParam({ name: 'verificationId', description: 'Teacher verification ID' })
  @ApiResponse({
    status: 200,
    description: 'Verification details retrieved successfully',
    type: AdminVerificationDetailDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  @ApiResponse({ status: 404, description: 'Verification not found' })
  async getVerificationById(@Param('verificationId') verificationId: string) {
    const result = await this.adminService.getVerificationById(verificationId);

    return {
      success: true,
      data: result,
    };
  }

  @Post('teachers/:verificationId/approve')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve teacher verification' })
  @ApiParam({ name: 'verificationId', description: 'Teacher verification ID' })
  @ApiBody({ description: 'Admin notes for approval', type: AdminNotesDto })
  @ApiResponse({
    status: 200,
    description: 'Teacher approved successfully',
    type: AdminVerificationActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Verification already processed',
  })
  @ApiResponse({ status: 404, description: 'Verification not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async approveTeacher(
    @Param('verificationId') verificationId: string,
    @Body() body: AdminNotesDto,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.approveTeacher(
      verificationId,
      body.notes ?? '',
      adminId,
    );

    return {
      success: true,
      message: 'Teacher approved successfully',
      data: result,
    };
  }

  @Post('teachers/:verificationId/reject')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject teacher verification' })
  @ApiParam({ name: 'verificationId', description: 'Teacher verification ID' })
  @ApiBody({ description: 'Admin notes for rejection', type: AdminNotesDto })
  @ApiResponse({
    status: 200,
    description: 'Teacher rejected successfully',
    type: AdminVerificationActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Verification already processed',
  })
  @ApiResponse({ status: 404, description: 'Verification not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async rejectTeacher(
    @Param('verificationId') verificationId: string,
    @Body() body: AdminNotesDto,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.rejectTeacher(
      verificationId,
      body.notes ?? '',
      adminId,
    );

    return {
      success: true,
      message: 'Teacher rejected successfully',
      data: result,
    };
  }

  @Get('courses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all courses with admin access' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number for pagination',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Number of items per page',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: CourseStatus,
    description: 'Filter by course status',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    type: String,
    description: 'Filter by category slug',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by course title or description',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    type: String,
    description: 'Field to sort by',
  })
  @ApiQuery({
    name: 'order',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort order',
  })
  @ApiResponse({
    status: 200,
    description: 'List of courses',
    type: AdminCourseListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async getAllCourses(@Query() query: AdminCoursesQueryDto) {
    const result = await this.adminService.getAllCourses(query);

    return {
      success: true,
      data: result,
    };
  }

  @Post('courses/:courseId/unpublish')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Unpublish a course' })
  @ApiParam({ name: 'courseId', description: 'Course ID to unpublish' })
  @ApiResponse({
    status: 200,
    description: 'Course unpublished successfully',
    type: AdminCourseActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Course already in draft status',
  })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async unpublishCourse(
    @Param('courseId') courseId: string,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.unpublishCourse(courseId, adminId);

    return {
      success: true,
      message: 'Course unpublished successfully',
      data: result,
    };
  }

  @Delete('courses/:courseId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a course' })
  @ApiParam({ name: 'courseId', description: 'Course ID to delete' })
  @ApiResponse({
    status: 200,
    description: 'Course deleted successfully',
    type: AdminCourseActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Course has active enrollments',
  })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async deleteCourse(
    @Param('courseId') courseId: string,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.deleteCourse(courseId, adminId);

    return {
      success: true,
      message: 'Course deleted successfully',
      data: result,
    };
  }

  @Post('courses/:courseId/approve')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve a course pending review' })
  @ApiParam({ name: 'courseId', description: 'Course ID to approve' })
  @ApiBody({ description: 'Admin notes for approval', type: AdminNotesDto })
  @ApiResponse({
    status: 200,
    description: 'Course approved successfully',
    type: AdminCourseActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Course is not pending review',
  })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async approveCourse(
    @Param('courseId') courseId: string,
    @Body() body: AdminNotesDto,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.approveCourse(
      courseId,
      body.notes ?? '',
      adminId,
    );

    return {
      success: true,
      message: 'Course approved successfully',
      data: result,
    };
  }

  @Post('courses/:courseId/reject')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject a course pending review' })
  @ApiParam({ name: 'courseId', description: 'Course ID to reject' })
  @ApiBody({ description: 'Admin notes for rejection', type: AdminNotesDto })
  @ApiResponse({
    status: 200,
    description: 'Course rejected successfully',
    type: AdminCourseActionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - Course is not pending review',
  })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Admin access required',
  })
  async rejectCourse(
    @Param('courseId') courseId: string,
    @Body() body: AdminNotesDto,
    @GetUser('id') adminId: string,
  ) {
    const result = await this.adminService.rejectCourse(
      courseId,
      body.notes ?? '',
      adminId,
    );

    return {
      success: true,
      message: 'Course rejected successfully',
      data: result,
    };
  }
}
