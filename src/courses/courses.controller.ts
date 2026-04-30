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
import { getMulterOptions, FileType } from '../file/multer.config';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { CoursesService } from './courses.service';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { UserRole } from 'generated/prisma/client';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { GetCoursesDto } from './dto/get-courses.dto';
import { GetUser } from 'src/auth/decorators/get-user.decorators';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Post('add-course')
  @ApiBearerAuth()
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new course (Teacher only)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        categoryId: { type: 'string' },
        price: { type: 'number' },
        discountPrice: { type: 'number' },
        shortDescription: { type: 'string' },
        educationalLevel: { type: 'string' },
        gradeLevel: { type: 'string' },
        requirements: { type: 'array', items: { type: 'string' } },
        learningOutcomes: { type: 'array', items: { type: 'string' } },
        thumbnail: {
          type: 'string',
          format: 'binary',
        },
        previewVideo: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnail', maxCount: 1 },
        { name: 'previewVideo', maxCount: 1 },
      ],
      getMulterOptions(FileType.COURSE),
    ),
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
  @ApiOperation({
    summary: 'List all published courses with filtering and pagination',
  })
  @ApiResponse({ status: 200, description: 'Returns a list of courses' })
  async findAll(@Query() query: GetCoursesDto) {
    return this.coursesService.listCourses(query);
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get course details by ID or Slug' })
  @ApiResponse({ status: 200, description: 'Returns course details' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getCourseById(@Param('idOrSlug') identifier: string) {
    try {
      return await this.coursesService.getCourseById(identifier);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }

  @Put(':id')
  @ApiBearerAuth()
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an existing course (Teacher only)' })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'thumbnail', maxCount: 1 },
        { name: 'previewVideo', maxCount: 1 },
      ],
      getMulterOptions(FileType.COURSE),
    ),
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
