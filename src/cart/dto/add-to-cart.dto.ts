
import { IsNotEmpty, IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class AddToCartDto {
  @ApiProperty({ description: "Course ID to add to cart" })
  @IsNotEmpty()
  @IsString()
  courseId: string;
}

