import { IsNotEmpty, IsString, IsArray } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateTeacherApplicationDto {
  @IsNotEmpty()
  @IsString()
  headline!: string;

  @IsNotEmpty()
  @IsString()
  bio!: string;

  @IsNotEmpty()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => {
    // When sending multipart/form-data, arrays might come as a single string
    // e.g. "Math,Science" or "['Math','Science']"
    if (typeof value === 'string') {
      try {
        // Try parsing as JSON array
        return JSON.parse(value);
      } catch {
        // Fallback to comma separation
        return value.split(',').map((item) => item.trim());
      }
    }
    return value;
  })
  expertise!: string[];

  @IsNotEmpty()
  @IsString()
  documentType!: string;
}
