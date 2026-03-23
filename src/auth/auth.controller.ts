import {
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
import { AuthService } from './auth.service';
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
import {
  SigninDto,
  SignupDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
} from './dto/auth.dto';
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
  constructor(private readonly authService: AuthService) {}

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

  // Google OAuth routes
  @ApiExcludeEndpoint()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth(@Req() req, @Res() res: Response) {
    res.redirect(
      process.env.FRONTEND_URL || 'http://localhost:3000/auth/callback',
    );
  }

  @ApiExcludeEndpoint()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthRedirect(@Req() req, @Res() res: Response) {
    const result = await this.authService.googleLogin(req);
    res.redirect(
      `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback?accessToken=${result.data.tokens.accessToken}&refreshToken=${result.data.tokens.refreshToken}`,
    );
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
    description: 'Token validation result',
    schema: {
      type: 'object',
      properties: {
        tokenValid: { type: 'boolean', example: true },
        userId: { type: 'string', example: 'user-123' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Token invalid or expired',
    schema: {
      type: 'object',
      properties: {
        tokenValid: { type: 'boolean', example: false },
        message: { type: 'string', example: 'Token is invalid or expired.' },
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
