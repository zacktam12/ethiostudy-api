import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class ChatMessagePartDto {
  @ApiProperty({ description: 'The text content of the message part' })
  @IsString()
  @IsNotEmpty()
  text: string;
}

export class ChatHistoryDto {
  @ApiProperty({
    description: 'The role of the message sender',
    enum: ['user', 'model'],
  })
  @IsString()
  @IsNotEmpty()
  role: 'user' | 'model';

  @ApiProperty({
    type: [ChatMessagePartDto],
    description: 'The parts of the message',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatMessagePartDto)
  parts: ChatMessagePartDto[];
}

export class ChatRequestDto {
  @ApiProperty({ description: 'The current message from the user' })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiPropertyOptional({
    type: [ChatHistoryDto],
    description: 'Previous conversation history',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryDto)
  history?: ChatHistoryDto[];
}
