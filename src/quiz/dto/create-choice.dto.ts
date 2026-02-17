import { IsBoolean, IsString } from 'class-validator';

export class CreateChoiceDto {
  @IsString()
  text: string;

  @IsBoolean()
  isCorrect: boolean;
}
