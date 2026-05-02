import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { getProductionFrontendUrl } from '../common/utils/frontend-url.util';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import { v4 as uuidv4 } from 'uuid';
import * as QRCode from 'qrcode';
import { CertificateResponseDto } from './dto/certificate-response.dto';
import { FileService } from '../file/file.service';
import { FileType } from '../file/multer.config';

@Injectable()
export class CertificateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileService: FileService,
  ) {}

  async verifyCertificate(
    certificateId: string,
  ): Promise<CertificateResponseDto> {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id: certificateId },
      include: {
        enrollment: {
          include: {
            student: true,
            course: true,
          },
        },
      },
    });

    if (!certificate) throw new NotFoundException('Certificate not found');

    return {
      certificateId: certificate.id,
      studentName: `${certificate.enrollment.student.firstName} ${certificate.enrollment.student.lastName}`,
      courseName: certificate.enrollment.course.title,
      completionDate: certificate.enrollment.createdAt
        .toISOString()
        .split('T')[0],
      certificateUrl: this.fileService.resolveUrl(certificate.filePath),
    };
  }

  async getUserCertificates(userId: string): Promise<CertificateResponseDto[]> {
    const certificates = await this.prisma.certificate.findMany({
      where: {
        enrollment: {
          studentId: userId,
        },
      },
      include: {
        enrollment: {
          include: {
            student: true,
            course: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return certificates.map((cert) => ({
      certificateId: cert.id,
      studentName: `${cert.enrollment.student.firstName} ${cert.enrollment.student.lastName}`,
      courseName: cert.enrollment.course.title,
      completionDate:
        cert.enrollment.completedAt?.toISOString().split('T')[0] ??
        cert.enrollment.createdAt.toISOString().split('T')[0],
      certificateUrl: this.fileService.resolveUrl(cert.filePath),
    }));
  }

  async generateCertificate(
    enrollmentId: string,
    userId: string,
  ): Promise<CertificateResponseDto> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        student: true,
        course: {
          include: {
            teacher: {
              include: {
                user: true,
              },
            },
          },
        },
        certificate: true,
      },
    });

    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.studentId !== userId)
      throw new ForbiddenException(
        'You can only generate certificates for your own enrollments',
      );
    if (enrollment.status !== 'completed' && !enrollment.completedAt)
      throw new ForbiddenException('Course not completed yet');

    // Make sure they passed all final exams if any exist
    const finalExams = await this.prisma.quiz.findMany({
      where: {
        section: { courseId: enrollment.courseId },
        type: 'FINAL_EXAM',
      },
    });

    for (const exam of finalExams) {
      const passedAttempt = await this.prisma.quizAttempt.findFirst({
        where: {
          studentId: userId,
          quizId: exam.id,
          score: { gte: exam.passScore },
          status: 'COMPLETED',
        },
      });

      if (!passedAttempt) {
        throw new ForbiddenException(
          `You must pass the final exam "${exam.title}" to get your certificate.`,
        );
      }
    }

    if (enrollment.certificate) {
      return {
        certificateId: enrollment.certificate.id,
        studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`,
        courseName: enrollment.course.title,
        completionDate:
          enrollment.completedAt?.toISOString().split('T')[0] ?? '',
        certificateUrl: this.fileService.resolveUrl(enrollment.certificate.filePath),
      };
    }

    const certificateId = `cert_${uuidv4()}`;
    const fileName = `${certificateId}.pdf`;

    const teacherName = enrollment.course.teacher?.user
      ? `${enrollment.course.teacher.user.firstName} ${enrollment.course.teacher.user.lastName}`
      : 'Instructor';

    const studentName = `${enrollment.student.firstName} ${enrollment.student.lastName}`;
    const completionDate =
      enrollment.completedAt?.toISOString().split('T')[0] ?? '';

    // Generate QR code for verification
    const frontendUrl = getProductionFrontendUrl(process.env.FRONTEND_URL);
    const verificationUrl = `${frontendUrl}/verify/certificate/${certificateId}`;
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl);

    // Generate PDF into a buffer instead of writing to disk
    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      // Light textured background
      doc.rect(0, 0, doc.page.width, doc.page.height).fill('#fdfbf7');

      // Decorative border
      doc
        .rect(20, 20, doc.page.width - 40, doc.page.height - 40)
        .lineWidth(2)
        .strokeColor('#c41e3a')
        .stroke();

      doc
        .rect(25, 25, doc.page.width - 50, doc.page.height - 50)
        .lineWidth(0.5)
        .strokeColor('#c41e3a')
        .stroke();

      // Ribbon image top-right
      const ribbonPath = path.join(
        process.cwd(),
        'uploads',
        'certificate-assets',
        'ribbon.png',
      );
      if (fs.existsSync(ribbonPath)) {
        doc.image(ribbonPath, doc.page.width - 150, 40, { width: 100 });
      }

      // Certificate Title
      doc
        .fillColor('#1a1a1a')
        .font('Helvetica-Bold')
        .fontSize(48)
        .text('CERTIFICATE', 60, 120);

      doc
        .fontSize(20)
        .font('Helvetica')
        .fillColor('#444444')
        .text('OF COMPLETION', 60, 165);

      // Presented To
      doc
        .fillColor('#888888')
        .fontSize(12)
        .font('Helvetica')
        .text('THIS IS TO CERTIFY THAT', 60, 230);

      // Recipient Name
      const scriptFontPath = path.join(
        process.cwd(),
        'fonts',
        'GreatVibes-Regular.ttf',
      );
      if (fs.existsSync(scriptFontPath)) {
        doc
          .font(scriptFontPath)
          .fillColor('#c41e3a')
          .fontSize(60)
          .text(studentName, 60, 260, { width: 500, align: 'left' });
      } else {
        doc
          .font('Times-BoldItalic')
          .fillColor('#c41e3a')
          .fontSize(48)
          .text(studentName, 60, 260, { width: 500, align: 'left' });
      }

      // Horizontal line under name
      doc
        .moveTo(60, 330)
        .lineTo(400, 330)
        .strokeColor('#e0e0e0')
        .lineWidth(1)
        .stroke();

      // Course Title
      doc
        .fillColor('#1a1a1a')
        .fontSize(14)
        .font('Helvetica-Bold')
        .text(`HAS SUCCESSFULLY COMPLETED THE COURSE`, 60, 360);

      doc
        .fillColor('#c41e3a')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text(enrollment.course.title.toUpperCase(), 60, 385, { width: 480 });

      // Certification text
      doc
        .fontSize(11)
        .font('Helvetica')
        .fillColor('#666666')
        .text(
          `Issued on ${completionDate} by Ethio Study Learning Platform. This achievement recognizes the dedication and effort put forth in mastering the course materials and requirements.`,
          60,
          450,
          { width: 400, align: 'left', lineGap: 4 },
        );

      // QR Code for verification
      doc.image(qrCodeDataUrl, doc.page.width - 160, 450, { width: 80 });
      doc
        .fontSize(8)
        .fillColor('#888888')
        .text('Scan to verify', doc.page.width - 160, 535, {
          width: 80,
          align: 'center',
        });

      // Signatures
      const sigY = doc.page.height - 150;

      // Left Signature
      doc
        .moveTo(60, sigY + 40)
        .lineTo(200, sigY + 40)
        .strokeColor('#333')
        .stroke();
      doc
        .fontSize(10)
        .fillColor('#1a1a1a')
        .font('Helvetica-Bold')
        .text('ETHIO STUDY', 60, sigY + 50);
      doc
        .fontSize(8)
        .fillColor('#888888')
        .font('Helvetica')
        .text('Authorized Platform', 60, sigY + 65);

      // Right Signature
      const rightSigX = doc.page.width - 200;
      doc
        .moveTo(rightSigX, sigY + 40)
        .lineTo(rightSigX + 140, sigY + 40)
        .strokeColor('#333')
        .stroke();
      doc
        .fontSize(10)
        .fillColor('#1a1a1a')
        .font('Helvetica-Bold')
        .text(teacherName.toUpperCase(), rightSigX, sigY + 50);
      doc
        .fontSize(8)
        .fillColor('#888888')
        .font('Helvetica')
        .text('Course Instructor', rightSigX, sigY + 65);

      // Certificate ID (Serial Number) at the bottom
      doc
        .fontSize(9)
        .fillColor('#aaaaaa')
        .text(`Certificate ID: ${certificateId}`, 60, doc.page.height - 50);

      doc.end();
    });

    // Upload PDF buffer via FileService (local or R2)
    const certificateKey = await this.fileService.uploadBuffer(
      pdfBuffer,
      fileName,
      FileType.CERTIFICATE,
      'application/pdf',
    );

    await this.prisma.certificate.create({
      data: {
        id: certificateId,
        enrollmentId,
        filePath: certificateKey,
      },
    });

    return {
      certificateId,
      studentName,
      courseName: enrollment.course.title,
      completionDate,
      certificateUrl: this.fileService.resolveUrl(certificateKey),
    };
  }
}
