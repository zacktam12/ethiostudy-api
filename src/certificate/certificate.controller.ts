// src/certificate/certificate.controller.ts
import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { CertificateService } from './certificate.service';
// import { JwtAuthGuard } from '../auth/guards/jwt.guard';
import { GetUser } from '../auth/decorators/get-user.decorators';
import { JwtGuard } from 'src/auth/guards/jwt-auth.guard';
import { CertificateResponseDto } from './dto/certificate-response.dto';
// import { CertificateResponseDto } from './dto/certificate-response.dto';

@UseGuards(JwtGuard)
@Controller('enrollments')
export class CertificateController {
  constructor(private readonly certificateService: CertificateService) {}

  @Get(':enrollmentId/certificate')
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
}
