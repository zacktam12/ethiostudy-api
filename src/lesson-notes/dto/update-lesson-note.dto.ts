import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsInt, Min } from 'class-validator';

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

  @ApiProperty({
    example: 325,
    description: 'Video timestamp in seconds where the note was taken.',
    minimum: 0,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  timestamp?: number;
}
