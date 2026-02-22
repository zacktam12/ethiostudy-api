import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RatingsService } from './ratings.service';
import { CreateRatingDto } from './dto/create-rating.dto';
import { GetRatingsDto } from './dto/get-ratings.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../../generated/prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorators';

@ApiTags('Ratings')
@ApiBearerAuth()
@Controller('courses/:courseId/ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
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

  @Get()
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
}
