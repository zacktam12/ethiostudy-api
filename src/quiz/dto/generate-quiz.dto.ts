import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { QuestionType, QuizType } from 'generated/prisma/enums';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateQuizDto {
  @ApiProperty({
    description: 'The ID of the section to generate the quiz from',
    example: 'section_123',
  })
  @IsString()
  sectionId: string;

  @ApiProperty({
    description: 'Number of questions to generate (1-50)',
    example: 5,
    minimum: 1,
    maximum: 50,
  })
  @IsNumber()
  @Min(1)
  @Max(50)
  numQuestions: number;

  @ApiProperty({
    description: 'Difficulty level of the questions',
    example: 'medium',
  })
  @IsString()
  difficulty: string;

  @ApiProperty({
    description: 'Type of questions to generate',
    enum: QuestionType,
    example: QuestionType.MULTIPLE_CHOICE,
  })
  @Transform(({ value }) => {
    if (value === 'multiple_choice') return QuestionType.MULTIPLE_CHOICE;
    if (value === 'true_false') return QuestionType.TRUE_FALSE;
    return value;
  })
  @IsEnum(QuestionType)
  questionType: QuestionType;

  @ApiPropertyOptional({
    description:
      'Time limit for the quiz in minutes. Defaults to numQuestions * 2',
    example: 10,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  timeLimit?: number;

  @ApiPropertyOptional({
    description: 'Passing score percentage (1-100). Defaults to 70',
    example: 70,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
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
    type: 'string',
    format: 'binary',
    description:
      'Optional file (DOCX, PDF, TXT) to generate the quiz from. If not provided, the section content will be used.',
  })
  file?: any;
}
