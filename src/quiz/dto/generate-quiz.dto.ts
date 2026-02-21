import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { QuestionType } from 'generated/prisma/enums';

export class GenerateQuizDto {
  @IsString()
  lessonId: string;

  @IsNumber()
  @Min(1)
  @Max(50)
  numQuestions: number;

  @IsString()
  difficulty: string;

  @Transform(({ value }) => {
    if (value === 'multiple_choice') return QuestionType.MULTIPLE_CHOICE;
    if (value === 'true_false') return QuestionType.TRUE_FALSE;
    return value;
  })
  @IsEnum(QuestionType)
  questionType: QuestionType;

  @IsOptional()
  @IsNumber()
  @Min(1)
  timeLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  passScore?: number;
}
