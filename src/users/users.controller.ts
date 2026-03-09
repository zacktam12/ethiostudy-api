import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  Post,
  Delete,
  Param,
  ForbiddenException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import 'multer';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { User } from '../../generated/prisma/client';
import { UpdateProfileDto } from './dto/update-users-profile.dto';
import { AddToWishlistDto } from './dto/add-to-wishlist.dto';
import { FileInterceptor } from '@nestjs/platform-express';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.usersService.updateProfile(userId, body, file);
  }

  @Post(':userId/wishlist')
  @ApiOperation({ summary: 'Add a course to user wishlist' })
  async addToWishlist(
    @GetUser('id') currentUserId: string,
    @Param('userId') paramUserId: string,
    @Body() dto: AddToWishlistDto,
  ) {
    if (currentUserId !== paramUserId) {
      throw new ForbiddenException('You can only modify your own wishlist');
    }
    return this.usersService.addToWishlist(paramUserId, dto.courseId);
  }

  @Delete(':userId/wishlist/:courseId')
  @ApiOperation({ summary: 'Remove a course from user wishlist' })
  async removeFromWishlist(
    @GetUser('id') currentUserId: string,
    @Param('userId') paramUserId: string,
    @Param('courseId') courseId: string,
  ) {
    if (currentUserId !== paramUserId) {
      throw new ForbiddenException('You can only modify your own wishlist');
    }
    return this.usersService.removeFromWishlist(paramUserId, courseId);
  }

  @Get(':userId/wishlist')
  @ApiOperation({ summary: 'Get user wishlist' })
  async getWishlist(
    @GetUser('id') currentUserId: string,
    @Param('userId') paramUserId: string,
  ) {
    if (currentUserId !== paramUserId) {
      throw new ForbiddenException('You can only view your own wishlist');
    }
    return this.usersService.getWishlist(paramUserId);
  }
}
