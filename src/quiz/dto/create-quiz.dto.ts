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
import { Transform, Type } from 'class-transformer';
import { CreateQuestionDto } from './create-question.dto';

export enum QuizMode {
  MANUAL = 'manual',
  BULK = 'bulk',
}

export class CreateQuizDto {
  @IsEnum(QuizMode)
  mode: QuizMode;

  @IsString()
  sectionId: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  timeLimit?: number;

  @IsOptional()
  @IsNumber()
  passScore?: number;



@Type(() => Boolean)
@IsOptional()
@IsBoolean()
isPreview?: boolean;
  

  @ValidateIf((o) => o.mode === QuizMode.MANUAL)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionDto)
  questions?: CreateQuestionDto[];
}
