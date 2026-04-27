import { Test, TestingModule } from '@nestjs/testing';
import { TwoFactorService } from './two-factor.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as speakeasy from 'speakeasy';

// Mock speakeasy
jest.mock('speakeasy');
const mockedSpeakeasy = speakeasy;

// Mock QRCode
jest.mock('qrcode', () => ({
  toDataURL: jest
    .fn()
    .mockResolvedValue('data:image/png;base64,mocked-qr-code'),
}));

describe('TwoFactorService', () => {
  let service: TwoFactorService;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('mock-token'),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      if (key === 'APP_NAME') return 'EthioStudy';
      if (key === 'JWT_SECRET') return 'mock-secret';
      if (key === 'JWT_REFRESH_SECRET') return 'mock-refresh-secret';
      return null;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TwoFactorService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<TwoFactorService>(TwoFactorService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('setup2FA', () => {
    it('should generate secret and QR code for user', async () => {
      const userId = 'user_1';
      const mockUser = {
        id: userId,
        email: 'test@example.com',
        twoFactorSecret: null,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockPrisma.user.update.mockResolvedValue({
        ...mockUser,
        twoFactorSecret: 'SECRET',
      });

      // Mock speakeasy.generateSecret
      mockedSpeakeasy.generateSecret.mockReturnValue({
        base32: 'JBSWY3DPEHPK3PXP',
        otpauth_url:
          'otpauth://totp/EthioStudy:test@example.com?secret=JBSWY3DPEHPK3PXP',
      } as any);

      const result = await service.setup2FA(userId);

      expect(result).toHaveProperty('otpauthUrl');
      expect(result).toHaveProperty('qrCodeDataUrl');
      expect(result).toHaveProperty('secret');
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.setup2FA('invalid_id')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('enable2FA', () => {
    it('should enable 2FA with valid TOTP code', async () => {
      const userId = 'user_1';
      const totpCode = '123456';
      const mockUser = {
        id: userId,
        twoFactorSecret: 'JBSWY3DPEHPK3PXP',
        isTwoFactorEnabled: false,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockPrisma.user.update.mockResolvedValue({
        ...mockUser,
        isTwoFactorEnabled: true,
      });

      // Mock TOTP verification
      mockedSpeakeasy.totp.verify.mockReturnValue(true);

      const result = await service.enable2FA(userId, totpCode);

      expect(result).toEqual({
        message: 'Two-factor authentication enabled successfully.',
      });
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { isTwoFactorEnabled: true },
      });
    });

    it('should throw BadRequestException if 2FA not setup', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user_1',
        twoFactorSecret: null,
      });

      await expect(service.enable2FA('user_1', '123456')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid TOTP code', async () => {
      const mockUser = {
        id: 'user_1',
        twoFactorSecret: 'JBSWY3DPEHPK3PXP',
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedSpeakeasy.totp.verify.mockReturnValue(false);

      await expect(service.enable2FA('user_1', '000000')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('disable2FA', () => {
    it('should disable 2FA with valid TOTP code', async () => {
      const userId = 'user_1';
      const totpCode = '123456';
      const mockUser = {
        id: userId,
        twoFactorSecret: 'JBSWY3DPEHPK3PXP',
        isTwoFactorEnabled: true,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockPrisma.user.update.mockResolvedValue({
        id: userId,
        isTwoFactorEnabled: false,
        twoFactorSecret: null,
      });

      mockedSpeakeasy.totp.verify.mockReturnValue(true);

      const result = await service.disable2FA(userId, totpCode);

      expect(result).toEqual({
        message: 'Two-factor authentication disabled successfully.',
      });
    });

    it('should throw BadRequestException if 2FA not enabled', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user_1',
        isTwoFactorEnabled: false,
      });

      await expect(service.disable2FA('user_1', '123456')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('verify2FALogin', () => {
    it('should verify TOTP and return tokens on successful login', async () => {
      const userId = 'user_1';
      const totpCode = '123456';
      const mockUser = {
        id: userId,
        email: 'test@example.com',
        role: 'STUDENT',
        firstName: 'John',
        lastName: 'Doe',
        twoFactorSecret: 'JBSWY3DPEHPK3PXP',
        isTwoFactorEnabled: true,
      };

      mockPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockPrisma.user.update.mockResolvedValue(mockUser);
      mockedSpeakeasy.totp.verify.mockReturnValue(true);

      const result = await service.verify2FALogin(userId, totpCode);

      expect(result.success).toBe(true);
      expect(result.message).toBe('Login successful.');
      expect(result.data).toHaveProperty('user');
      expect(result.data).toHaveProperty('tokens');
    });

    it('should throw UnauthorizedException if user not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.verify2FALogin('invalid_id', '123456'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw BadRequestException if 2FA not enabled', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user_1',
        isTwoFactorEnabled: false,
      });

      await expect(service.verify2FALogin('user_1', '123456')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for invalid TOTP code', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user_1',
        isTwoFactorEnabled: true,
        twoFactorSecret: 'SECRET',
      });
      mockedSpeakeasy.totp.verify.mockReturnValue(false);

      await expect(service.verify2FALogin('user_1', '000000')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('verifyTOTP', () => {
    it('should return true for valid TOTP code', () => {
      mockedSpeakeasy.totp.verify.mockReturnValue(true);

      const result = service.verifyTOTP('SECRET', '123456');

      expect(result).toBe(true);
    });

    it('should return false for invalid TOTP code', () => {
      mockedSpeakeasy.totp.verify.mockReturnValue(false);

      const result = service.verifyTOTP('SECRET', '000000');

      expect(result).toBe(false);
    });
  });
});
