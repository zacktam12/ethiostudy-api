import { IsInt, Min } from 'class-validator';

export class MarkLessonCompleteDto {
  @IsInt()
  @Min(0)
  watchedDuration: number;
}
