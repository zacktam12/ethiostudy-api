import { IsNumber, IsPositive, IsString, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreatePayoutDto {
  @ApiProperty({ example: 500, description: "Amount to withdraw in ETB" })
  @IsNumber()
  @IsPositive()
  @Min(100, { message: "Minimum payout amount is 100 ETB" })
  amount: number;

  @ApiProperty({ example: "Commercial Bank of Ethiopia" })
  @IsString()
  bankName: string;

  @ApiProperty({ example: "Abebe Kebede" })
  @IsString()
  accountName: string;

  @ApiProperty({ example: "1000123456789" })
  @IsString()
  accountNumber: string;
}
