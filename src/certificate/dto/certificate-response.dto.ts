// src/certificate/dto/certificate-response.dto.ts
export class CertificateResponseDto {
  certificateId: string;
  studentName: string;
  courseName: string;
  completionDate: string;
  certificateUrl: string | null;
}
