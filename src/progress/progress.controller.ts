import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ProgressService } from './progress.service';
import { MarkLessonCompleteDto } from './dto/mark-lesson-complete.dto';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { GetUser } from 'src/auth/decorators/get-user.decorators';

@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Post('lessons/:lessonId/complete')
  @UseGuards(JwtGuard)
  async markLessonComplete(
    @Param('lessonId') lessonId: string,
    @Body() dto: MarkLessonCompleteDto,
    @GetUser('id') userId: string,
  ) {
    return this.progressService.markLessonComplete(
      lessonId,
      dto.watchedDuration,
      userId,
    );
  }
}
