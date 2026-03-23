import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  Patch,
  Param,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { TeachersService } from './teachers.service';
import { CreateTeacherApplicationDto } from './dto/create-teacher-application.dto';
import { UpdateTeacherProfileDto } from './dto/update-teacher-profile.dto';
import { GetTeacherCoursesDto } from './dto/get-teacher-courses.dto';
import { GetTeacherProfileResponseDto } from './dto/get-teacher-profile-response.dto';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { User, UserRole } from '../../generated/prisma/client';

@ApiTags('Teachers')
@Controller('teachers')
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get(':id/profile')
  @ApiOperation({ summary: 'Get public teacher profile by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns the teacher profile',
    type: GetTeacherProfileResponseDto,
  })
  async getTeacherProfile(@Param('id') id: string) {
    return this.teachersService.getTeacherProfile(id);
  }

  @Post('apply')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Apply to become a teacher' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        bio: { type: 'string' },
        expertise: { type: 'array', items: { type: 'string' } },
        documentType: { type: 'string' },
        document: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('document'))
  async apply(
    @GetUser() user: User,
    @Body() dto: CreateTeacherApplicationDto,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          // Validates file type using a regex for pdf, jpg, jpeg, png
          new FileTypeValidator({ fileType: /\.(pdf|jpg|jpeg|png)$/ }),
        ],
      }),
    )
    document: Express.Multer.File,
  ) {
    return this.teachersService.applyForTeacher(user, dto, document);
  }

  @Patch('me/profile')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update authenticated teacher profile' })
  @ApiResponse({
    status: 200,
    description: 'Teacher profile updated successfully',
  })
  @Roles(UserRole.TEACHER)
  async updateTeacherProfile(
    @GetUser('id') userId: string,
    @Body() dto: UpdateTeacherProfileDto,
  ) {
    return this.teachersService.updateTeacherProfile(userId, dto);
  }

  @Get('me/courses')
  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get authenticated teacher's courses" })
  @ApiResponse({
    status: 200,
    description: 'Returns list of courses with stats and pagination',
  })
  @Roles(UserRole.TEACHER)
  async getMyCourses(
    @GetUser('id') userId: string,
    @Query() query: GetTeacherCoursesDto,
  ) {
    return this.teachersService.getTeacherCourses(userId, query);
  }
}
