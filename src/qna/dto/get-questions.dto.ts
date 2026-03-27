/* eslint-disable prettier/prettier */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class GetQuestionsDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({
    enum: ['lesson', 'section', 'course'],
    example: 'lesson',
  })
  @IsString()
  @IsOptional()
  @IsIn(['lesson', 'section', 'course'])
  scope?: string;

  @ApiPropertyOptional({
    enum: ['recent', 'popular', 'unanswered'],
    example: 'recent',
  })
  @IsString()
  @IsOptional()
  @IsIn(['recent', 'popular', 'unanswered'])
  sortBy?: string;

  // Add these alongside scope and sortBy!
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  courseId?: string;
}
