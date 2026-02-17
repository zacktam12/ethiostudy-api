import { IsNotEmpty, IsString } from 'class-validator';

export class InitializePaymentDto {
  @IsNotEmpty()
  @IsString()
  courseId: string;
}
