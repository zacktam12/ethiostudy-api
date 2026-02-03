import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { User } from '../../generated/prisma/client';

@UseGuards(JwtGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@GetUser() user: User) {
    return this.usersService.getMe(user.id);
  }

  //placeholder for profile update

  // @Put('me')
  // updateMe(@GetUser('id') userId: string, @Body() body: any) {
  //   // Note: Use FileInterceptor for multipart/form-data
  //   return this.usersService.updateProfile(userId, body);
  // }
}
