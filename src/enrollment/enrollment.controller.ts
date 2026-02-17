import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Get,
  Query,
} from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { ListEnrollmentsDto } from './dto/list-enrollments.dto';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// import { GetUser } from '../auth/decorators/get-user.decorator';

@Controller()
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post('courses/:courseId/enroll')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.CREATED)
  async enroll(
    @Param('courseId') courseId: string,
    @GetUser('id') userId: string,
  ) {
    return this.enrollmentService.enroll(courseId, userId);
  }

   @Get('enrollments/:enrollmentId/progress')
  @UseGuards(JwtGuard)
  async getEnrollmentProgress(
    @Param('enrollmentId') enrollmentId: string,
    @GetUser('id') userId: string,
  ) {
    return this.enrollmentService.getEnrollmentProgress(
      enrollmentId,
      userId,
    );
  }


    @Get('enrollments')
  @UseGuards(JwtGuard)
  async listEnrollments(
    @Query() query: ListEnrollmentsDto,
    @GetUser('id') userId: string,
  ) {
    return this.enrollmentService.listEnrollments(
      userId,
      query,
    );
  }
}
