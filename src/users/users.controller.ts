import { BadRequestException, Body, Controller, Get, Patch, Post, Put, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { MulterFile, UsersService } from './users.service';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { User } from '../../generated/prisma/client';
import { UpdateProfileDto } from './dto/update-users-profile.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { Express } from 'express';


@UseGuards(JwtGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService,) {}

  @Get('me')
  getMe(@GetUser() user: User) {
    return this.usersService.getMe(user.id);
  }

@UseGuards(JwtGuard)
@Put('me')
@UseInterceptors(
  FileInterceptor('profileImage', {
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/\/(jpg|jpeg|png)$/)) {
        return cb(
          new BadRequestException('Only JPG and PNG images are allowed'),
          false,
        );
      }
      cb(null, true);
    },
    limits: {
      fileSize: 5 * 1024 * 1024,
    },
  }),
)
async updateProfile(
  @GetUser('id') userId: string,
  @Body() body: UpdateProfileDto,
  @UploadedFile() file?: MulterFile,
) {
  return this.usersService.updateProfile(userId, body, file);
}

    

}


  //placeholder for profile update
  // @Put('me')
  // updateMe(@GetUser('id') userId: string, @Body() body: any) {
  //   // Note: Use FileInterceptor for multipart/form-data
  //   return this.usersService.updateProfile(userId, body);
  // }

