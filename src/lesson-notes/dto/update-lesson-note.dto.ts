import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateLessonNoteDto {
  @ApiProperty({
    example: 'Updated note content after review.',
    description: 'The updated content of the note.',
    required: false,
  })
  @IsNotEmpty()
  @IsOptional()
  @IsString()
  content?: string;
}
