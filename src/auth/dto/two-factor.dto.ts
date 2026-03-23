import { IsString, IsNotEmpty, Length, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class Setup2FADto {
  // Empty body - just need auth token
}

export class Verify2FADto {
  @ApiProperty({
    description: '6-digit TOTP code from Google Authenticator',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty({ message: 'TOTP code is required' })
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  totpCode: string;
}

export class Verify2FALoginDto {
  @ApiProperty({
    description: 'User ID from login response',
    example: 'user-123',
  })
  @IsString()
  @IsNotEmpty({ message: 'User ID is required' })
  userId: string;

  @ApiProperty({
    description: '6-digit TOTP code from Google Authenticator',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty({ message: 'TOTP code is required' })
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  totpCode: string;
}

export class Disable2FADto {
  @ApiProperty({
    description: '6-digit TOTP code from Google Authenticator',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty({ message: 'TOTP code is required' })
  @Length(6, 6, { message: 'TOTP code must be exactly 6 digits' })
  totpCode: string;
}
