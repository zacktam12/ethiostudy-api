import { Module } from '@nestjs/common';

import { ReviewcourseService } from './reviewcourse.service';
import { ReviewcourseController } from './reviewcourse.controller';

@Module({
  controllers: [ReviewcourseController],
  providers: [ReviewcourseService],
})
export class ReviewCourseModule {}
