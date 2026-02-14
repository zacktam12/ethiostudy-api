import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateSectionDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(1)
  order: number;
}
