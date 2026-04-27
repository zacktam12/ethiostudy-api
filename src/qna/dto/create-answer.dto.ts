import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateAnswerDto {
  @ApiProperty({
    example: 'Layouts preserve state and do not re-render on navigation.',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({
    example: null,
    description: 'Optional ID of the parent answer for nested replies',
  })
  @IsString()
  @IsOptional()
  parentAnswerId?: string;
}
