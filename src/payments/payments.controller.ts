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
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Payment initialized' },
        data: {
          type: 'object',
          properties: {
            paymentUrl: {
              type: 'string',
              example: 'https://checkout.chapa.co/checkout/payment/123456789',
            },
            transactionId: { type: 'string', example: 'tx-123456789' },
            amount: { type: 'number', example: 299.99 },
            currency: { type: 'string', example: 'ETB' },
          },
        },
      },
    },
  })
  async initializePayment(
    @GetUser() user: User,
    @Body() dto: InitializePaymentDto,
  ) {
    return this.paymentsService.initializePayment(user, dto);
  }

  @Post('checkout-cart')
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Initialize cart checkout' })
  @ApiResponse({
    status: 201,
    description: 'Cart checkout initialized successfully',
  })
  async checkoutCart(@GetUser() user: User) {
    return this.paymentsService.checkoutCart(user);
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
        data: {
          type: 'object',
          properties: {
            transactionId: { type: 'string', example: 'tx-123456789' },
            status: { type: 'string', example: 'SUCCESS' },
            amount: { type: 'number', example: 299.99 },
            verifiedAt: { type: 'string', format: 'date-time' },
            enrollmentStatus: { type: 'string', example: 'ACTIVE' },
          },
        },
      },
    },
  })
  async verifyPayment(@Param('tx_ref') tx_ref: string) {
    return this.paymentsService.verifyPayment(tx_ref);
  }

  @Get('check-enrollment/:courseId')
  @UseGuards(JwtGuard)
  @ApiOperation({ summary: 'Check enrollment status for a course' })
  @ApiResponse({
    status: 200,
    description: 'Enrollment status check result',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            enrolled: { type: 'boolean', example: false },
            status: { type: 'string', example: null },
            paymentStatus: { type: 'string', example: null },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  })
  async checkEnrollmentStatus(
    @Param('courseId') courseId: string,
    @GetUser() user: User,
  ) {
    return {
      success: true,
      data: await this.paymentsService.checkEnrollmentStatus(user.id, courseId),
    };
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
