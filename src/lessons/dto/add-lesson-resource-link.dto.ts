import { IsNotEmpty, IsString, IsUrl } from 'class-validator';

export class AddLessonResourceLinkDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  @IsUrl({ require_protocol: true })
  url: string;
}
