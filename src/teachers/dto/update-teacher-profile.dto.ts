import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString, IsObject } from 'class-validator';

export class UpdateTeacherProfileDto {
  @ApiPropertyOptional({ example: 'Senior Web Developer' })
  @IsString()
  @IsOptional()
  headline?: string;

  @ApiPropertyOptional({ example: 'I have 10 years of experience...' })
  @IsString()
  @IsOptional()
  bio?: string;

  @ApiPropertyOptional({ example: ['React', 'Nodejs', 'TypeScript'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expertise?: string[];

  @ApiPropertyOptional({
    example: {
      twitter: 'https://twitter.com/...',
      github: 'https://github.com/...',
    },
    description: 'JSON object for social links',
  })
  @IsObject()
  @IsOptional()
  socialLinks?: Record<string, string>;
}
