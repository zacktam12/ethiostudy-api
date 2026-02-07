import {
  Controller,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { TeachersService } from './teachers.service';
import { CreateTeacherApplicationDto } from './dto/create-teacher-application.dto';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { User } from '../../generated/prisma/client';

@Controller('teachers')
@UseGuards(JwtGuard)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Post('apply')
  @UseInterceptors(FileInterceptor('document'))
  async apply(
    @GetUser() user: User,
    @Body() dto: CreateTeacherApplicationDto,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          // Validates file type using a regex for pdf, jpg, jpeg, png
          new FileTypeValidator({ fileType: /.(pdf|jpg|jpeg|png)$/ }),
        ],
      }),
    )
    document: Express.Multer.File,
  ) {
    return this.teachersService.applyForTeacher(user, dto, document);
  }
}
