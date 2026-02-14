import { IsArray } from 'class-validator';

export class ReorderSectionsDto {
  @IsArray()
  sections: { id: string; order: number }[];
}
