import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RatingsService } from './ratings.service';
import { CreateRatingDto } from './dto/create-rating.dto';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { GetRatingsDto } from './dto/get-ratings.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../../generated/prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorators';

@ApiTags('Ratings')
@ApiBearerAuth()
@Controller()
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post('courses/:courseId/ratings')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  async createRating(
    @Param('courseId') courseId: string,
    @Body() createRatingDto: CreateRatingDto,
    @GetUser('id') userId: string,
  ) {
    const rating = await this.ratingsService.createRating(
      userId,
      courseId,
      createRatingDto,
    );

    return {
      success: true,
      message: 'Rating submitted successfully',
      data: rating,
    };
  }

  @Get('courses/:courseId/ratings')
  async getCourseRatings(
    @Param('courseId') courseId: string,
    @Query() dto: GetRatingsDto,
  ) {
    const data = await this.ratingsService.getCourseRatings(courseId, dto);
    return {
      success: true,
      data,
    };
  }

  @Put('ratings/:ratingId')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  async updateRating(
    @Param('ratingId') ratingId: string,
    @Body() updateRatingDto: UpdateRatingDto,
    @GetUser('id') userId: string,
  ) {
    const rating = await this.ratingsService.updateRating(
      ratingId,
      userId,
      updateRatingDto,
    );

    return {
      success: true,
      message: 'Rating updated successfully',
      data: rating,
    };
  }

  @Delete('ratings/:ratingId')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  async deleteRating(
    @Param('ratingId') ratingId: string,
    @GetUser('id') userId: string,
  ) {
    await this.ratingsService.deleteRating(ratingId, userId);

    return {
      success: true,
      message: 'Rating deleted successfully',
    };
  }
}
