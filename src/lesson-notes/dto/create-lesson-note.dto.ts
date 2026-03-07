import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsInt, Min, IsString } from 'class-validator';

export class CreateLessonNoteDto {
  @ApiProperty({
    example: 'Important concept about React state management.',
    description: 'The content of the note taken by the student.',
  })
  @IsNotEmpty()
  @IsString()
  content: string;

  @ApiProperty({
    example: 325,
    description: 'Video timestamp in seconds where the note was taken.',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  timestamp: number;
}
