import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Put,
  Post,
  Delete,
  Param,
  ForbiddenException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import 'multer';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { User } from '../../generated/prisma/client';
import { UpdateProfileDto } from './dto/update-users-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { AddToWishlistDto } from './dto/add-to-wishlist.dto';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@ApiTags('Users')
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

  @Patch('change-password')
  @ApiOperation({ summary: 'Change user password' })
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'Password changed successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Password changed successfully.' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request - passwords do not match or validation failed',
    schema: {
      type: 'object',
      properties: {
        error: {
          type: 'string',
          example: 'New password and confirm password do not match.',
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - current password incorrect',
    schema: {
      type: 'object',
      properties: {
        error: { type: 'string', example: 'Current password is incorrect.' },
      },
    },
  })
  async changePassword(
    @GetUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(userId, dto);
  }
}
