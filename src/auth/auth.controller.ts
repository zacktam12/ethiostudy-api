import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiExcludeEndpoint,
  ApiQuery,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { getFrontendUrls, getProductionFrontendUrl } from '../common/utils/frontend-url.util';

import { AuthService } from './auth.service';
import { TwoFactorService } from './two-factor.service';
import {
  SigninDto,
  SignupDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
  GoogleTokenDto,
} from './dto/auth.dto';
import { Verify2FADto, Verify2FALoginDto } from './dto/two-factor.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';

import { JwtGuard } from './guards/jwt-auth.guard';
import { RefreshTokenGuard } from './guards/refresh-token.guard';
import { GetUser } from './decorators/get-user.decorators';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { User, UserRole } from '../../generated/prisma/client';
import { ThrottleAuth } from '../common/decorators/custom-throttle.decorator';

@ThrottleAuth()
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFactorService: TwoFactorService,
    private readonly config: ConfigService,
  ) {}

  @ApiOperation({ summary: 'Register a new user' })
  @Post('register')
  async register(@Body() dto: SignupDto) {
    const result = await this.authService.signup(dto);
    return {
      ...result,
      message:
        'Registration successful. Please check your email to verify your account.',
    };
  }

  @ApiOperation({ summary: 'Verify email' })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @ApiOperation({ summary: 'Verify email via browser link' })
  @ApiQuery({ name: 'token', required: true })
  @HttpCode(HttpStatus.OK)
  @Get('verify-email')
  async verifyEmailFromLink(@Query('token') token?: string) {
    if (!token) {
      throw new BadRequestException('Verification token is required');
    }

    return this.authService.verifyEmail(token);
  }

  @ApiOperation({ summary: 'Resend verification email' })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  async resendVerificationEmail(@Body() dto: ResendVerificationEmailDto) {
    return this.authService.resendVerificationEmail(dto);
  }

  @ApiOperation({ summary: 'Login user' })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: SigninDto) {
    const result = await this.authService.signin(dto);
    return {
      ...result,
      message: 'Login successful',
    };
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout user' })
  @UseGuards(JwtGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@GetUser('id') userId: string) {
    return this.authService.logout(userId);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Refresh access token' })
  @UseGuards(RefreshTokenGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refreshTokens(
    @GetUser('sub') userId: string,
    @GetUser('refreshToken') refreshToken: string,
  ) {
    return this.authService.refreshTokens(userId, refreshToken);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get admin resource' })
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin')
  getAdminResource(@GetUser() user: User) {
    return {
      message: 'This is a protected admin resource',
      user: user,
    };
  }

  @Get('google')
  @ApiExcludeEndpoint()
  async googleAuth(@Req() req, @Res() res: Response) {
    const redirect = req.query.redirect as string || '';
    const allowedOrigins = getFrontendUrls(process.env.FRONTEND_URL);

    // Try redirect param first, then Referer header, then fall back to first origin
    let matchedOrigin = allowedOrigins[0];
    if (redirect && allowedOrigins.includes(redirect)) {
      matchedOrigin = redirect;
    } else if (req.headers.referer) {
      try {
        const refererOrigin = new URL(req.headers.referer).origin;
        // Only match http/https origins (skip custom schemes like ethiostudy://)
        if (refererOrigin.startsWith('http')) {
          const match = allowedOrigins.find((o) => refererOrigin.startsWith(o));
          if (match) matchedOrigin = match;
        }
      } catch {}
    }

    // Build Google OAuth URL manually with state
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const callbackUrl = this.config.get<string>('GOOGLE_CALLBACK_URL') ||
      'http://localhost:3002/api/v1/auth/google/callback';

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId!);
    authUrl.searchParams.set('redirect_uri', callbackUrl);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'email profile');
    authUrl.searchParams.set('state', matchedOrigin);

    return res.redirect(authUrl.toString());
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiExcludeEndpoint()
  async googleAuthRedirect(@Req() req, @Res() res: Response) {
    const result = await this.authService.googleLogin(req);

    const accessToken = result.data.tokens.accessToken;
    const refreshToken = result.data.tokens.refreshToken;

    // Read frontend origin from OAuth state parameter (set during /auth/google)
    const frontendUrl = (req.query.state as string) ||
      getProductionFrontendUrl(process.env.FRONTEND_URL);
    return res.redirect(
      `${frontendUrl}/oauth-success?accessToken=${accessToken}&refreshToken=${refreshToken}`,
    );
  }

  @ApiOperation({ summary: 'Login with Google Access Token (Mobile)' })
  @Post('google/token')
  @HttpCode(HttpStatus.OK)
  async googleAuthToken(@Body() dto: GoogleTokenDto) {
    return this.authService.googleLoginWithToken(dto.accessToken);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Setup 2FA - Generate QR code and secret' })
  @UseGuards(JwtGuard)
  @Post('2fa/setup')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: 'QR code and secret generated',
    schema: {
      type: 'object',
      properties: {
        otpauthUrl: { type: 'string', example: 'otpauth://totp/MyApp:email@example.com?secret=JBSWY3DPEHPK3PXP&issuer=MyApp' },
        qrCodeDataUrl: { type: 'string', example: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...' },
        secret: { type: 'string', example: 'JBSWY3DPEHPK3PXP' },
      },
    },
  })
  async setup2FA(@GetUser('id') userId: string) {
    return this.twoFactorService.setup2FA(userId);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify 2FA code and enable 2FA' })
  @UseGuards(JwtGuard)
  @Post('2fa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: '2FA enabled successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Two-factor authentication enabled successfully.' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid TOTP code',
    schema: {
      type: 'object',
      properties: {
        error: { type: 'string', example: 'Invalid authentication code.' },
      },
    },
  })
  async enable2FA(@GetUser('id') userId: string, @Body() dto: Verify2FADto) {
    return this.twoFactorService.enable2FA(userId, dto.totpCode);
  }

  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable 2FA' })
  @UseGuards(JwtGuard)
  @Post('2fa/disable')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: '2FA disabled successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Two-factor authentication disabled successfully.' },
      }
    }
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid TOTP code',
    schema: {
      type: 'object',
      properties: {
        error: { type: 'string', example: 'Invalid authentication code.' },
      },
    },
  })
  async disable2FA(@GetUser('id') userId: string, @Body() dto: Verify2FADto) {
    return this.twoFactorService.disable2FA(userId, dto.totpCode);
  }

  @ApiOperation({ summary: 'Verify 2FA code for login' })
  @Post('2fa/verify-login')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Login successful.' },
        data: {
          type: 'object',
          properties: {
            user: { type: 'object' },
            tokens: { type: 'object' },
          },
        },
      }
    }
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid TOTP code',
    schema: {
      type: 'object',
      properties: {
        error: { type: 'string', example: 'Invalid authentication code.' },
      },
    },
  })
  async verify2FALogin(@Body() dto: Verify2FALoginDto) {
    return this.twoFactorService.verify2FALogin(dto.userId, dto.totpCode);
  }

  // ==================== PASSWORD RESET ====================

  @ApiOperation({ summary: 'Request password reset link' })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: 'Password reset link sent',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Password reset link has been sent via email.' },
      },
    },
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @ApiOperation({ summary: 'Verify password reset token' })
  @Get('reset-password')
  @ApiQuery({ name: 'token', description: 'Password reset token' })
  @ApiResponse({
    status: 200,
    description: 'Token valid or invalid',
    schema: {
      type: 'object',
      properties: {
        tokenValid: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Token is valid.' },
        userId: { type: 'string', example: 'user-123' },
      },
    },
  })
  async verifyResetToken(@Query('token') token: string) {
    return this.authService.verifyResetToken(token);
  }

  @ApiOperation({ summary: 'Reset password with token' })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: 'Password reset successful',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Password successfully reset.' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Token invalid or passwords do not match',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Token is invalid or expired.' },
      },
    },
  })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
