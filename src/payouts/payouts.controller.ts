import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PayoutsService } from './payouts.service';
import { CreatePayoutDto } from './dto/create-payout.dto';
import { UpdateBankDetailsDto } from './dto/update-bank-details.dto';
import { UpdatePayoutDto } from './dto/update-payout.dto';
import { JwtGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Payouts')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('payouts')
export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  @UseGuards(RolesGuard)
  @Roles('TEACHER')
  @Get('wallet')
  @ApiOperation({ summary: 'Get current teacher wallet details' })
  getMyWallet(@GetUser('id') userId: string) {
    return this.payoutsService.getMyWallet(userId);
  }

  @UseGuards(RolesGuard)
  @Roles('TEACHER')
  @Patch('bank-details')
  @ApiOperation({ summary: 'Save teacher payout bank details' })
  updateBankDetails(
    @GetUser('id') userId: string,
    @Body() updateBankDetailsDto: UpdateBankDetailsDto,
  ) {
    return this.payoutsService.updateBankDetails(userId, updateBankDetailsDto);
  }

  @UseGuards(RolesGuard)
  @Roles('TEACHER')
  @Get('my-requests')
  @ApiOperation({ summary: 'Get all payout requests for current teacher' })
  getMyPayouts(@GetUser('id') userId: string) {
    return this.payoutsService.getMyPayouts(userId);
  }

  @UseGuards(RolesGuard)
  @Roles('TEACHER')
  @Post('request')
  @ApiOperation({ summary: 'Request a new payout using saved bank details' })
  requestPayout(
    @GetUser('id') userId: string,
    @Body() createPayoutDto: CreatePayoutDto,
  ) {
    return this.payoutsService.requestPayout(userId, createPayoutDto);
  }

  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @Get('all')
  @ApiOperation({ summary: 'Admin: Get all payout requests' })
  getAllPayouts() {
    return this.payoutsService.getAllPayouts();
  }

  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @Patch(':id/status')
  @ApiOperation({
    summary: 'Admin: Update payout request status (Approve/Reject/Mark Paid)',
  })
  updatePayoutStatus(
    @Param('id') id: string,
    @Body() updatePayoutDto: UpdatePayoutDto,
  ) {
    return this.payoutsService.updatePayoutStatus(id, updatePayoutDto);
  }
}
