import { IsOptional, IsBoolean } from 'class-validator';

export class EnrollCourseDto {
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
