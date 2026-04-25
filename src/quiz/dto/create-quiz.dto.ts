import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateQuestionDto } from './create-question.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuizType } from 'generated/prisma/enums';

export enum QuizMode {
  MANUAL = 'manual',
  BULK = 'bulk',
}

export class CreateQuizDto {
  @ApiProperty({
    description: 'The mode of quiz creation',
    enum: QuizMode,
    example: QuizMode.MANUAL,
  })
  @IsEnum(QuizMode)
  mode: QuizMode;

  @ApiProperty({
    description: 'The ID of the section this quiz belongs to',
    example: 'section_123',
  })
  @IsString()
  sectionId: string;

  @ApiProperty({
    description: 'The title of the quiz',
    example: 'Chapter 1 Quiz',
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'A description of the quiz',
    example: 'Test your knowledge on Chapter 1',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Time limit in minutes',
    example: 30,
  })
  @IsOptional()
  @IsNumber()
  timeLimit?: number;

  @ApiPropertyOptional({
    description: 'Passing score percentage',
    example: 70,
  })
  @IsOptional()
  @IsNumber()
  passScore?: number;

  @ApiPropertyOptional({
    description:
      'The type of the quiz (PRACTICE, SECTION_QUIZ, FINAL_EXAM). Defaults to SECTION_QUIZ.',
    enum: Object.values(QuizType),
    example: QuizType.SECTION_QUIZ,
  })
  @IsOptional()
  @IsEnum(QuizType)
  type?: QuizType;

  @ApiPropertyOptional({
    description:
      'If true, returns the parsed quiz without saving to DB (useful for bulk upload preview)',
    example: false,
  })
  @Type(() => Boolean)
  @IsOptional()
  @IsBoolean()
  isPreview?: boolean;

  @ApiPropertyOptional({
    description: 'Array of questions (required if mode is MANUAL)',
    type: [CreateQuestionDto],
  })
  @ValidateIf((o) => o.mode === QuizMode.MANUAL)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionDto)
  questions?: CreateQuestionDto[];
}
