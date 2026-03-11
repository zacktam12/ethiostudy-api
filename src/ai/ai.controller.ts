import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AiService } from './ai.service';
import { ChatRequestDto } from './dto/chat.dto';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { Content } from '@google/generative-ai';

@ApiTags('AI Chatbot')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @UseGuards(JwtGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Chat with the Ethio-Study AI platform assistant (Navigation & FAQs)',
  })
  @ApiResponse({ status: 200, description: 'Successful chat response' })
  async chat(@Body() chatRequestDto: ChatRequestDto) {
    const history: Content[] | undefined = chatRequestDto.history?.map(
      (msg) => ({
        role: msg.role,
        parts: msg.parts.map((part) => ({ text: part.text })),
      }),
    );

    const response = await this.aiService.generateChatResponse(
      chatRequestDto.message,
      history,
    );

    return {
      success: true,
      message: response,
    };
  }
}
