import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min } from 'class-validator';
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

  @ApiPropertyOptional({ enum: ['lesson', 'section', 'course'], example: 'lesson' })
  @IsString()
  @IsOptional()
  scope?: string;

  @ApiPropertyOptional({ enum: ['recent', 'popular', 'unanswered'], example: 'recent' })
  @IsString()
  @IsOptional()
  sortBy?: string;
}
