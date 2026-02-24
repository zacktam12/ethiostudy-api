import {
    Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';



import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { UserRole } from 'generated/prisma/enums';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { AdminNotesDto } from './dto/admin-note.dto';


@Controller('admin')
@UseGuards(JwtGuard, RolesGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}
  @Get('teachers/pending')
  @Roles(UserRole.ADMIN)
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
}