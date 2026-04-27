import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AdminNotesDto {
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  notes?: string;
}
