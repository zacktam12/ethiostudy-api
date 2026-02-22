import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminService } from './admin.service';



import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { UserRole } from 'generated/prisma/enums';
import { PendingVerificationsQueryDto } from './dto/pending-varifications-query.dto';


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
}