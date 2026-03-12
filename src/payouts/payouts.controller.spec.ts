import { Test, TestingModule } from '@nestjs/testing';
import { PayoutsController } from './payouts.controller';
import { PayoutsService } from './payouts.service';

describe('PayoutsController', () => {
  let controller: PayoutsController;

  const payoutsServiceMock = {
    getMyWallet: jest.fn(),
    updateBankDetails: jest.fn(),
    getMyPayouts: jest.fn(),
    requestPayout: jest.fn(),
    getAllPayouts: jest.fn(),
    updatePayoutStatus: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PayoutsController],
      providers: [
        {
          provide: PayoutsService,
          useValue: payoutsServiceMock,
        },
      ],
    }).compile();

    controller = module.get<PayoutsController>(PayoutsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
