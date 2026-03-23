import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PayoutStatus } from '../../../generated/prisma/client';

export class UpdatePayoutDto {
  @ApiProperty({ enum: PayoutStatus })
  @IsEnum(PayoutStatus)
  status: PayoutStatus;

  @ApiPropertyOptional({ example: 'Transaction successful' })
  @IsString()
  @IsOptional()
  adminNotes?: string;

  @ApiPropertyOptional({ example: 'CHAPA-123456789' })
  @IsString()
  @IsOptional()
  transactionRef?: string;
}
