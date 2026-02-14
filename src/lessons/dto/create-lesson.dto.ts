import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateLessonDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  article?: string; // HTML content

  @IsOptional()
  @IsInt()
  @Min(1)
   @Type(() => Number)
  duration?: number;

  @IsInt()
  @Min(1)
   @Type(() => Number)
  order: number;

  @IsOptional()
  @IsBoolean()
     @Type(() => Boolean)
  isFree?: boolean;


}
