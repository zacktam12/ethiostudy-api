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

    // Generate a professional serial-style certificate ID
    // Format: ES-[YEAR][MONTH][DAY]-[RANDOM_HEX]
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    const certificateId = `ES-${dateStr}-${randomSuffix}`;
    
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
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 0,
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const width = doc.page.width;
      const height = doc.page.height;

      // Background color
      doc.rect(0, 0, width, height).fill('#fdfbf7');

      // Decorative outer border
      doc
        .rect(30, 30, width - 60, height - 60)
        .lineWidth(3)
        .strokeColor('#1a1a1a')
        .stroke();

      // Decorative inner border (red)
      doc
        .rect(40, 40, width - 80, height - 80)
        .lineWidth(1.5)
        .strokeColor('#c41e3a')
        .stroke();

      // Corners
      const cornerSize = 40;
      // Top Left
      doc
        .rect(30, 30, cornerSize, cornerSize)
        .fill('#1a1a1a');
      // Top Right
      doc
        .rect(width - 30 - cornerSize, 30, cornerSize, cornerSize)
        .fill('#1a1a1a');
      // Bottom Left
      doc
        .rect(30, height - 30 - cornerSize, cornerSize, cornerSize)
        .fill('#1a1a1a');
      // Bottom Right
      doc
        .rect(width - 30 - cornerSize, height - 30 - cornerSize, cornerSize, cornerSize)
        .fill('#1a1a1a');

      // Logo/Ribbon image - moved to top center or left
      const ribbonPath = path.join(
        process.cwd(),
        'uploads',
        'certificate-assets',
        'ribbon.png',
      );
      if (fs.existsSync(ribbonPath)) {
        doc.image(ribbonPath, width / 2 - 50, 60, { width: 100 });
      }

      // Certificate Title
      doc
        .fillColor('#1a1a1a')
        .font('Helvetica-Bold')
        .fontSize(42)
        .text('CERTIFICATE OF COMPLETION', 0, 180, {
          align: 'center',
          width: width,
        });

      // Presented To
      doc
        .fillColor('#666666')
        .fontSize(14)
        .font('Helvetica')
        .text('THIS IS PROUDLY PRESENTED TO', 0, 245, {
          align: 'center',
          width: width,
        });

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
          .fontSize(64)
          .text(studentName, 0, 275, { align: 'center', width: width });
      } else {
        doc
          .font('Times-BoldItalic')
          .fillColor('#c41e3a')
          .fontSize(54)
          .text(studentName, 0, 275, { align: 'center', width: width });
      }

      // Horizontal separator
      doc
        .moveTo(width / 2 - 150, 355)
        .lineTo(width / 2 + 150, 355)
        .strokeColor('#e0e0e0')
        .lineWidth(1)
        .stroke();

      // Course Title
      doc
        .fillColor('#666666')
        .fontSize(12)
        .font('Helvetica')
        .text(`FOR SUCCESSFULLY COMPLETING THE COURSE`, 0, 375, {
          align: 'center',
          width: width,
        });

      doc
        .fillColor('#1a1a1a')
        .fontSize(28)
        .font('Helvetica-Bold')
        .text(enrollment.course.title.toUpperCase(), 0, 400, {
          align: 'center',
          width: width,
        });

      // Certification text - Moved UP to avoid signature overlap
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#888888')
        .text(
          `Issued on ${completionDate} by Ethio Study Learning Platform.`,
          0,
          435, // Moved from 450 to 435
          { align: 'center', width: width },
        );

      // Signatures
      const sigY = height - 110; // Moved slightly down from 120
      const sigWidth = 200;
      const centerX = width / 2;

      // Platform Signature (Centered)
      // A more compact, elegant scribble - Moved DOWN to sit on the line
      doc.save();
      doc.translate(centerX - 40, sigY - 25); 
      doc.lineWidth(1.5);
      doc.lineCap('round');
      doc.lineJoin('round');
      doc.strokeColor('#003366');

      // Compact scribble paths
      doc.moveTo(0, 15)
         .bezierCurveTo(5, -5, 15, -5, 20, 10)      // First loop
         .bezierCurveTo(25, 25, 35, 0, 45, 5)   // Middle wave
         .bezierCurveTo(55, 10, 60, 25, 80, 15)   // Final flourish
         .stroke();
      
      // Short, elegant underline flourish sitting directly on the line
      doc.moveTo(-5, 22)
         .bezierCurveTo(25, 18, 55, 25, 85, 20)
         .stroke();
      
      doc.restore();

      // Add a "Signature" label above the line for clarity
      doc
        .fontSize(7)
        .fillColor('#aaaaaa')
        .font('Helvetica')
        .text('OFFICIAL SIGNATURE', centerX - sigWidth / 2, sigY - 32, { 
          width: sigWidth,
          align: 'center',
        });

      doc
        .moveTo(centerX - sigWidth / 2, sigY)
        .lineTo(centerX + sigWidth / 2, sigY)
        .strokeColor('#333')
        .lineWidth(1)
        .stroke();
      doc
        .fontSize(12)
        .fillColor('#1a1a1a')
        .font('Helvetica-Bold')
        .text('ETHIO STUDY', centerX - sigWidth / 2, sigY + 10, {
          width: sigWidth,
          align: 'center',
        });
      doc
        .fontSize(9)
        .fillColor('#888888')
        .font('Helvetica')
        .text('Authorized Certification Board', centerX - sigWidth / 2, sigY + 25, {
          width: sigWidth,
          align: 'center',
        });

      // QR Code for verification - Moved further LEFT to avoid corner
      const qrSize = 55; // Slightly smaller
      const qrX = width - 150; // Moved from -110 to -150
      const qrY = height - 105;
      
      doc.image(qrCodeDataUrl, qrX, qrY, {
        width: qrSize,
      });
      doc
        .fontSize(7)
        .fillColor('#aaaaaa')
        .text('SCAN TO VERIFY', qrX, qrY + qrSize + 5, {
          align: 'center',
          width: qrSize,
        });

      // Certificate ID (Serial Number) - Moved RIGHT to avoid corner
      doc
        .fontSize(8)
        .fillColor('#cccccc')
        .text(`Certificate ID: ${certificateId}`, 80, height - 45); // Moved from 50 to 80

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
