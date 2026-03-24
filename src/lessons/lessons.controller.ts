import {
  Controller,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Get,
  Patch,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { LessonsService } from './lessons.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { ReorderLessonsDto } from './dto/lesson-reorder.dto';
import { getMulterOptions, FileType } from '../file/multer.config';

@Controller()
@UseGuards(JwtGuard)
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Post('sections/:sectionId/lessons')
  @UseInterceptors(FileInterceptor('video', getMulterOptions(FileType.VIDEO)))
  createLesson(
    @GetUser('id') userId: string,
    @Param('sectionId') sectionId: string,
    @Body() dto: CreateLessonDto,
    @UploadedFile() video?: Express.Multer.File,
  ) {
    return this.lessonsService.createLesson(userId, sectionId, dto, video);
  }

  @Post('lessons/:lessonId/resources')
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.DOCUMENT)))
  uploadLessonResource(
    @GetUser('id') userId: string,
    @Param('lessonId') lessonId: string,
    @Body('title') title: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.lessonsService.addLessonResource(userId, lessonId, file, title);
  }

  @Post('lessons/:lessonId/resources/link')
  addLessonResourceLink(
    @GetUser('id') userId: string,
    @Param('lessonId') lessonId: string,
    @Body('title') title: string,
    @Body('url') url: string,
  ) {
    return this.lessonsService.addLessonResourceLink(
      userId,
      lessonId,
      title,
      url,
    );
  }

  @Get('lessons/:lessonId/resources')
  getLessonResources(@Param('lessonId') lessonId: string) {
    return this.lessonsService.getLessonResources(lessonId);
  }

  @Delete('resources/:resourceId')
  deleteLessonResource(
    @GetUser('id') userId: string,
    @Param('resourceId') resourceId: string,
  ) {
    return this.lessonsService.deleteLessonResource(userId, resourceId);
  }

  @Put('lessons/:id')
  @UseInterceptors(FileInterceptor('video', getMulterOptions(FileType.VIDEO)))
  updateLesson(
    @GetUser('id') userId: string,
    @Param('id') lessonId: string,
    @Body() dto: UpdateLessonDto,
    @UploadedFile() video?: Express.Multer.File,
  ) {
    return this.lessonsService.updateLesson(userId, lessonId, dto, video);
  }

  @Delete('lessons/:id')
  deleteLesson(@GetUser('id') userId: string, @Param('id') lessonId: string) {
    return this.lessonsService.deleteLesson(userId, lessonId);
  }

  @Get('lessons/:id')
  getLesson(@Param('id') id: string) {
    return this.lessonsService.getLesson(id);
  }

  @Get('sections/:id/lessons')
  getAllLessons(@Param('id') id: string) {
    return this.lessonsService.getAllLessons(id);
  }

  @Patch('lessons/reorder')
  async reorder(@Body() dto: ReorderLessonsDto, @GetUser('id') userId: string) {
    await this.lessonsService.reorderLessons(dto, userId);

    return {
      success: true,
      message: 'Sections reordered successfully',
    };
  }
}
