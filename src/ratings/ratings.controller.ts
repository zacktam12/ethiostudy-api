/* eslint-disable prettier/prettier */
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
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
  @ApiOperation({
    summary: 'Submit a new rating (Students only)',
    description:
      'Allows enrolled students to rate a course if they have completed at least 25% of the content.',
  })
  @ApiResponse({
    status: 201,
    description: 'Rating submitted successfully',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - Not enrolled, insufficient progress, or already rated',
  })
  @ApiNotFoundResponse({ description: 'Course not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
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
  @ApiOperation({
    summary: 'Get all ratings for a course',
    description:
      'Retrieve paginated ratings for a specific course with sorting and filtering options.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns ratings data including average and distribution',
  })
  @ApiNotFoundResponse({ description: 'Course not found' })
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
  @ApiOperation({
    summary: 'Update an existing rating',
    description: 'Allows students to update their own rating within a course.',
  })
  @ApiResponse({
    status: 200,
    description: 'Rating updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - User does not own this rating',
  })
  @ApiNotFoundResponse({ description: 'Rating not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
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
  @ApiOperation({
    summary: 'Delete a rating',
    description: 'Allows students to delete their own rating.',
  })
  @ApiResponse({
    status: 200,
    description: 'Rating deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - User does not own this rating',
  })
  @ApiNotFoundResponse({ description: 'Rating not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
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

  @Get('courses/:courseId/ratings/me')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get current user rating for a course',
    description:
      'Fetches the rating that the current student submitted for a course',
  })
  @ApiResponse({ status: 200, description: 'Returns your rating' })
  @ApiNotFoundResponse({ description: 'Rating not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  async getMyRating(
    @Param('courseId') courseId: string,
    @GetUser('id') userId: string,
  ) {
    const rating = await this.ratingsService.getMyRating(userId, courseId);

    return {
      success: true,
      data: rating,
    };
  }
}
