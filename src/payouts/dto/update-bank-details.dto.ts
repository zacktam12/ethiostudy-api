import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class UpdateBankDetailsDto {
  @ApiProperty({ example: 'Commercial Bank of Ethiopia' })
  @IsString()
  bankName: string;

  @ApiProperty({ example: 'Abebe Kebede' })
  @IsString()
  accountName: string;

  @ApiProperty({ example: '1000123456789' })
  @IsString()
  accountNumber: string;
}
