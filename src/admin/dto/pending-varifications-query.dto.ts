import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export enum VerificationSortField {
  submittedAt = 'createdAt',
  documentType = 'documentType',
}

export enum SortOrder {
  asc = 'asc',
  desc = 'desc',
}

export class PendingVerificationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit?: number = 20;

  @IsOptional()
  @IsEnum(VerificationSortField)
  sortBy?: VerificationSortField = VerificationSortField.submittedAt;

  @IsOptional()
  @IsEnum(SortOrder)
  order?: SortOrder = SortOrder.desc;

  @IsOptional()
  @IsString()
  search?: string; // search teacher name or email
}
