import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import * as argon from 'argon2';

@Injectable()
export class TwoFactorService {
  private readonly logger = new Logger(TwoFactorService.name);
  private readonly appName: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {
    this.appName = this.config.get<string>('APP_NAME') || 'EthioStudy';
  }

  /**
   * Generate 2FA secret and QR code for setup
   */
  async setup2FA(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Generate a new secret
    const secret = speakeasy.generateSecret({
      name: `${this.appName}:${user.email}`,
      length: 20,
    });

    // Store the secret temporarily (not enabled yet until verified)
    // We'll encrypt it before storing
    const encryptedSecret = await argon.hash(secret.base32);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: secret.base32, // Store the plain secret, will be verified before enabling
      },
    });

    // Generate QR code
    const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);

    this.logger.log(`2FA setup initiated for user: ${userId}`);

    return {
      otpauthUrl: secret.otpauth_url,
      qrCodeDataUrl,
      // Also return the secret for manual entry
      secret: secret.base32,
    };
  }

  /**
   * Verify TOTP code and enable 2FA
   */
  async enable2FA(userId: string, totpCode: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.twoFactorSecret) {
      throw new BadRequestException(
        '2FA setup not initiated. Please setup 2FA first.',
      );
    }

    // Verify the TOTP code
    const isValid = this.verifyTOTP(user.twoFactorSecret, totpCode);

    if (!isValid) {
      throw new BadRequestException('Invalid authentication code.');
    }

    // Enable 2FA for the user
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        isTwoFactorEnabled: true,
      },
    });

    this.logger.log(`2FA enabled for user: ${userId}`);

    return {
      message: 'Two-factor authentication enabled successfully.',
    };
  }

  /**
   * Disable 2FA (requires TOTP verification)
   */
  async disable2FA(userId: string, totpCode: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isTwoFactorEnabled || !user.twoFactorSecret) {
      throw new BadRequestException('2FA is not enabled for this account.');
    }

    // Verify the TOTP code
    const isValid = this.verifyTOTP(user.twoFactorSecret, totpCode);

    if (!isValid) {
      throw new BadRequestException('Invalid authentication code.');
    }

    // Disable 2FA and remove the secret
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        isTwoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    this.logger.log(`2FA disabled for user: ${userId}`);

    return {
      message: 'Two-factor authentication disabled successfully.',
    };
  }

  /**
   * Verify TOTP code for login
   */
  async verify2FALogin(userId: string, totpCode: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (!user.isTwoFactorEnabled || !user.twoFactorSecret) {
      throw new BadRequestException('2FA is not enabled for this account.');
    }

    // Verify the TOTP code
    const isValid = this.verifyTOTP(user.twoFactorSecret, totpCode);

    if (!isValid) {
      throw new BadRequestException('Invalid authentication code.');
    }

    // Generate tokens
    const tokens = await this.getTokens(user.id, user.email, user.role);
    await this.updateRefreshToken(user.id, tokens.refresh_token);

    this.logger.log(`2FA login successful for user: ${userId}`);

    return {
      success: true,
      message: 'Login successful.',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        tokens: {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresIn: 3600,
        },
      },
    };
  }

  /**
   * Verify TOTP code
   */
  verifyTOTP(secret: string, token: string): boolean {
    return speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: token,
      window: 1, // Allow 1 step before/after for clock drift
    });
  }

  /**
   * Check if user has 2FA enabled
   */
  async is2FAEnabled(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isTwoFactorEnabled: true },
    });

    return user?.isTwoFactorEnabled ?? false;
  }

  private async getTokens(
    userId: string,
    email: string,
    role: string,
  ): Promise<{ access_token: string; refresh_token: string }> {
    const payload = {
      sub: userId,
      email,
      role,
    };

    const secret = this.config.get('JWT_SECRET');
    const refreshSecret = this.config.get('JWT_REFRESH_SECRET');

    const [at, rt] = await Promise.all([
      this.jwt.signAsync(payload, {
        expiresIn: '1h',
        secret: secret,
      }),
      this.jwt.signAsync(payload, {
        expiresIn: '7d',
        secret: refreshSecret,
      }),
    ]);

    return {
      access_token: at,
      refresh_token: rt,
    };
  }

  private async updateRefreshToken(userId: string, rt: string) {
    const hash = await argon.hash(rt);
    await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        hashedRefreshToken: hash,
      },
    });
  }
}
