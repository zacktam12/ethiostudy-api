// src/certificate/certificate.controller.ts
import { Controller, Get, Param, UseGuards, Public } from '@nestjs/common';
import { CertificateService } from './certificate.service';
// import { JwtAuthGuard } from '../auth/guards/jwt.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { CertificateResponseDto } from './dto/certificate-response.dto';
// import { CertificateResponseDto } from './dto/certificate-response.dto';

@Controller('certificates')
export class CertificateController {
  constructor(private readonly certificateService: CertificateService) {}

  @UseGuards(JwtGuard)
  @Get()
  async getMyCertificates(
    @GetUser('id') userId: string,
  ): Promise<{ success: true; data: CertificateResponseDto[] }> {
    const certificates = await this.certificateService.getUserCertificates(userId);
    return {
      success: true,
      data: certificates,
    };
  }

  @UseGuards(JwtGuard)
  @Get('enrollments/:enrollmentId')
  async getCertificate(
    @Param('enrollmentId') enrollmentId: string,
    @GetUser('id') userId: string,
  ): Promise<{ success: true; data: CertificateResponseDto }> {
    const certificate = await this.certificateService.generateCertificate(enrollmentId, userId);
    return {
      success: true,
      data: certificate,
    };
  }

  @Get(':certificateId/verify')
  async verifyCertificate(
    @Param('certificateId') certificateId: string,
  ): Promise<{ success: true; data: CertificateResponseDto }> {
    const certificate = await this.certificateService.verifyCertificate(certificateId);
    return {
      success: true,
      data: certificate,
    };
  }
}
