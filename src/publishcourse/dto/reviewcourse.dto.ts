import { IsOptional, IsBoolean } from 'class-validator';

export class ReviewCourseDto
 {
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
