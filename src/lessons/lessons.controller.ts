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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { LessonsService } from './lessons.service';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { GetUser } from 'src/auth/decorators/get-user.decorators';
import { AuthGuard } from '@nestjs/passport';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// import { GetUser } from '../auth/decorators/get-user.decorator';

@Controller()
@UseGuards(JwtGuard)
export class LessonsController {
  constructor(private readonly lessonsService: LessonsService) {}

  @Post('sections/:sectionId/lessons')
  @UseInterceptors(FileInterceptor('video'))
  createLesson(
    @GetUser('id') userId: string,
    @Param('sectionId') sectionId: string,
    @Body() dto: CreateLessonDto,
    @UploadedFile() video?: Express.Multer.File,
  ) {
    return this.lessonsService.createLesson(userId, sectionId, dto, video);
  }

  @Put('lessons/:id')
  @UseInterceptors(FileInterceptor('video'))
  updateLesson(
    @GetUser('id') userId: string,
    @Param('id') lessonId: string,
    @Body() dto: UpdateLessonDto,
    @UploadedFile() video?: Express.Multer.File,
  ) {
    return this.lessonsService.updateLesson(userId, lessonId, dto, video);
  }

  @Delete('lessons/:id')
  deleteLesson(
    @GetUser('id') userId: string,
    @Param('id') lessonId: string,
  ) {
    return this.lessonsService.deleteLesson(userId, lessonId);
  }

  @Get('lessons/:id')
  getLesson(@Param('id') id: string){
   return  this.lessonsService.getLesson(id);
  }

  @Get('sections/:id/lessons')
  getAllLessons(@Param('id') id: string){
    return this.lessonsService.getAllLessons(id);
  }
}
