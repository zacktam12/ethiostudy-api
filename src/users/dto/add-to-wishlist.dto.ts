import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class AddToWishlistDto {
  @ApiProperty({
    description: 'The ID of the course to be added to the wishlist',
    example: 'course-123',
  })
  @IsString()
  @IsNotEmpty()
  courseId: string;
}
