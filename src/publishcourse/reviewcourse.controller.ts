import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { CoursesService } from 'src/courses/courses.service';
// import { PublishcourseService } from './publishcourse.service';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { ReviewcourseService } from './reviewcourse.service';

@UseGuards(JwtGuard)
@Controller('publishcourse')
export class ReviewcourseController {

    constructor(private reviewCourseService: ReviewcourseService){}

  @Post(':courseId/publish')
  async publishCourse(
    @Param('courseId') courseId: string,
    @GetUser('id') userId: string,
  ) {
    return this.reviewCourseService.reviewCourse(courseId, userId);
  }
}
