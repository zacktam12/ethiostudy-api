import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { EnrollmentService } from './enrollment.service';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// import { GetUser } from '../auth/decorators/get-user.decorator';

@Controller('courses')
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post(':courseId/enroll')
  @UseGuards(JwtGuard)
  @HttpCode(HttpStatus.CREATED)
  async enroll(
    @Param('courseId') courseId: string,
    @GetUser('id') userId: string,
  ) {
    return this.enrollmentService.enroll(courseId, userId);
  }
}
