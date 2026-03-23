import { IsNumber, IsPositive, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePayoutDto {
  @ApiProperty({ example: 500, description: 'Amount to withdraw in ETB' })
  @IsNumber()
  @IsPositive()
  @Min(100, { message: 'Minimum payout amount is 100 ETB' })
  amount: number;
}
