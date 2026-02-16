import {
  IsArray,
  ValidateNested,
  IsString,
  IsInt,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

class LessonOrderItemDto {
  @IsString()
  id: string;

  @IsInt()
  @Min(1)
  order: number;
}

export class ReorderLessonsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LessonOrderItemDto)
  lessons: LessonOrderItemDto[];
}
