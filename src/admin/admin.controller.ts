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
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';



import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { UserRole } from '../../generated/prisma/enums';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { AdminCoursesQueryDto } from './dto/admin-courses-query.dto';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { AdminNotesDto } from './dto/admin-note.dto';
import { CourseStatus } from '../../generated/prisma/enums';


@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}
  
  @Get('teachers/pending')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get pending teacher verifications' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] })
  async getPendingTeacherVerifications(
    @Query() query: PendingVerificationsQueryDto,
  ) {
    const result = await this.adminService.getPendingVerifications(query);

    return {
      success: true,
      data: result,
    };
  }

   @Post('teachers/:verificationId/approve')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve teacher verification' })
  @ApiResponse({ status: 200, description: 'Teacher approved successfully' })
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

  // REJECT
  @Post('teachers/:verificationId/reject')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject teacher verification' })
  @ApiResponse({ status: 200, description: 'Teacher rejected successfully' })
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

  // ==================== COURSE MANAGEMENT ====================

  @Get('courses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all courses with admin access' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: CourseStatus })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] })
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
  @ApiResponse({ status: 200, description: 'Course unpublished successfully' })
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
  @ApiResponse({ status: 200, description: 'Course deleted successfully' })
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
}