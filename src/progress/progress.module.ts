import { Module } from '@nestjs/common';
import { ProgressService } from './progress.service';
import { ProgressController } from './progress.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { CertificateModule } from '../certificate/certificate.module';

@Module({
  imports: [NotificationsModule, CertificateModule],
  providers: [ProgressService],
  controllers: [ProgressController],
  exports: [ProgressService],
})
export class ProgressModule {}
