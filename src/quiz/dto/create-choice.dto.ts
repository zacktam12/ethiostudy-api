import { IsBoolean, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateChoiceDto {
  @ApiProperty({
    description: 'The text content of the choice',
    example: 'Addis Ababa',
  })
  @IsString()
  text: string;

  @ApiProperty({
    description: 'Whether this choice is the correct answer',
    example: true,
  })
  @IsBoolean()
  isCorrect: boolean;
}
