import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InitializePaymentDto {
  @ApiProperty({
    description: 'The ID of the course to enroll in',
    example: 'course_123456789',
  })
  @IsNotEmpty()
  @IsString()
  courseId: string;
}
