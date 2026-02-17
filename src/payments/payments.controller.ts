import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  UseGuards,
  Req,
  Headers, // Import Headers
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { InitializePaymentDto } from './dto/initialize-payment.dto';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { User } from '../../generated/prisma/client';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

@ApiTags('Payments')
@Controller('payments')
@ApiBearerAuth()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('initialize')
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Initialize course payment' })
  @ApiResponse({
    status: 201,
    description: 'Payment initialized successfully',
    schema: {
      type: 'object',
      properties: {
        checkout_url: {
          type: 'string',
          example: 'https://checkout.chapa.co/checkout/payment/123456789',
        },
        tx_ref: { type: 'string', example: 'tx-123456789' },
      },
    },
  })
  async initializePayment(
    @GetUser() user: User,
    @Body() dto: InitializePaymentDto,
  ) {
    return this.paymentsService.initializePayment(user, dto);
  }

  @Get('verify/:tx_ref')
  @ApiOperation({ summary: 'Verify payment status' })
  @ApiResponse({
    status: 200,
    description: 'Payment verification status',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Payment verified successfully' },
        data: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'COMPLETED' },
            tx_ref: { type: 'string', example: 'tx-123456789' },
            paidAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  })
  async verifyPayment(@Param('tx_ref') tx_ref: string) {
    return this.paymentsService.verifyPayment(tx_ref);
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Handle Chapa payment webhook' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  async handleWebhook(
    @Body() body: any,
    @Headers('x-chapa-signature') signature: string,
  ) {
    return this.paymentsService.handleWebhook(body, signature);
  }
}
