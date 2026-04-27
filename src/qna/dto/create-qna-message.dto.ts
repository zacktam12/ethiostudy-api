import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateQNAMessageDto {
  @ApiProperty({ example: 'How do I handle Next.js layouts?' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    example:
      'I am confused about when to use client vs server components in layouts.',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ example: 'sec-2' })
  @IsString()
  @IsOptional()
  sectionId?: string;

  @ApiPropertyOptional({ example: 'course-1' })
  @IsString()
  @IsOptional()
  courseId?: string;
}
