import {
  Controller,
  Post,
  Put,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  Get,
  Param,
  NotFoundException,
  Query,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { CoursesService } from './courses.service';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { UserRole } from 'generated/prisma/client';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { GetCoursesDto } from './dto/get-courses.dto';
import { GetUser } from 'src/auth/decorators/get-user.decorators';

@Controller('courses')
@UseGuards(JwtGuard, RolesGuard)
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post('add-course')
  @Roles(UserRole.TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'thumbnail', maxCount: 1 },
      { name: 'previewVideo', maxCount: 1 },
    ]),
  )
  async createCourse(
    @GetUser('id') id,
    @Body() dto: CreateCourseDto,
    @UploadedFiles()
    files: {
      thumbnail?: Express.Multer.File[];
      previewVideo?: Express.Multer.File[];
    },
  ) {
    return this.coursesService.createCourse(
      id,
      dto,
      files.thumbnail?.[0],
      files.previewVideo?.[0],
    );
  }

  @Get()
  async findAll(@Query() query: GetCoursesDto) {
    return this.coursesService.listCourses(query);
  }

  @Get(':id')
  async getCourseById(@Param('id') courseId: string) {
    try {
      return await this.coursesService.getCourseById(courseId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
  @Put(':id')
  @Roles(UserRole.TEACHER)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'thumbnail', maxCount: 1 },
      { name: 'previewVideo', maxCount: 1 },
    ]),
  )
  async updateCourse(
    @GetUser('id') userId: string,
    @Param('id') courseId: string,
    @Body() dto: UpdateCourseDto,
    @UploadedFiles()
    files: {
      thumbnail?: Express.Multer.File[];
      previewVideo?: Express.Multer.File[];
    },
  ) {
    return this.coursesService.updateCourse(
      userId,
      courseId,
      dto,
      files?.thumbnail?.[0],
      files?.previewVideo?.[0],
    );
  }
}
