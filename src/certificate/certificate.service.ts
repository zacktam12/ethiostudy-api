import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import { v4 as uuidv4 } from 'uuid';
import { CertificateResponseDto } from './dto/certificate-response.dto';

@Injectable()
export class CertificateService {
  constructor(private readonly prisma: PrismaService) {}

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
        certificateUrl: enrollment.certificate.filePath,
      };
    }

    const certificateId = `cert_${uuidv4()}`;
    const uploadDir = path.join(process.cwd(), 'uploads', 'certificates');
    fs.mkdirSync(uploadDir, { recursive: true });

    const fileName = `${certificateId}.pdf`;
    const filePath = path.join(uploadDir, fileName);

    const teacherName = enrollment.course.teacher?.user
      ? `${enrollment.course.teacher.user.firstName} ${enrollment.course.teacher.user.lastName}`
      : 'Instructor';

    const studentName = `${enrollment.student.firstName} ${enrollment.student.lastName}`;
    const completionDate =
      enrollment.completedAt?.toISOString().split('T')[0] ?? '';

    await new Promise<void>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      // Light textured background
      doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f5f5f5');

      // Ribbon image top-right
      const ribbonPath = path.join(
        process.cwd(),
        'uploads',
        'certificate-assets',
        'ribbon.png',
      );
      if (fs.existsSync(ribbonPath)) {
        doc.image(ribbonPath, doc.page.width - 150, 20, { width: 120 });
      }

      // // Company Name - Ethio Study
      // doc.fillColor('black')
      //    .fontSize(14)
      //    .font('Helvetica-Bold')
      //    .text('ETHIO STUDY', 60, 80);

      // Certificate Title
      doc
        .fillColor('black')
        .font('Helvetica-Bold')
        .fontSize(52)
        .text('CERTIFICATE', 60, 120);

      doc.fontSize(22).font('Helvetica').text('OF COMPLETION', 60, 160);

      // Presented To - Gray color
      doc
        .fillColor('#888888')
        .fontSize(12)
        .font('Helvetica')
        .text('PRESENTED TO', 60, 220);

      // Recipient Name - Red cursive/script font
      const scriptFontPath = path.join(
        process.cwd(),
        'fonts',
        'GreatVibes-Regular.ttf',
      );
      if (fs.existsSync(scriptFontPath)) {
        doc
          .font(scriptFontPath)
          .fillColor('#c41e3a')
          .fontSize(56)
          .text(studentName, 60, 260, { width: 500, align: 'left' });

        // Underline for name
        const nameWidth = doc.widthOfString(studentName);
        doc
          .moveTo(60, 325)
          .lineTo(60 + nameWidth, 325)
          .strokeColor('#c41e3a')
          .lineWidth(1)
          .stroke();
      } else {
        // Fallback to Times-Bold-Italic
        doc
          .font('Times-BoldItalic')
          .fillColor('#c41e3a')
          .fontSize(42)
          .text(studentName, 60, 265, { width: 500, align: 'left' });

        // Underline for name
        const nameWidth = doc.widthOfString(studentName);
        doc
          .moveTo(60, 315)
          .lineTo(60 + nameWidth, 315)
          .strokeColor('#c41e3a')
          .lineWidth(1)
          .stroke();
      }

      // Course Title
      doc
        .fillColor('black')
        .fontSize(14)
        .font('Helvetica-Bold')
        .text(
          `FOR COMPLETING THE COURSE ${enrollment.course.title.toUpperCase()}`,
          60,
          345,
        );

      // Certification text
      doc
        .fontSize(11)
        .font('Helvetica')
        .fillColor('#333333')
        .text(
          `This is to certify that ${studentName} successfully completed '${enrollment.course.title}' online course on ${completionDate}.`,
          60,
          395,
          { width: 500, align: 'left', lineGap: 8 },
        );

      // Left Signature - Script font
      const leftSigFontPath = path.join(
        process.cwd(),
        'fonts',
        'signature-left.ttf',
      );
      if (fs.existsSync(leftSigFontPath)) {
        doc
          .font(leftSigFontPath)
          .fillColor('black')
          .fontSize(24)
          .text('ETHIO STUDY', 60, doc.page.height - 160);
      } else if (fs.existsSync(scriptFontPath)) {
        doc
          .font(scriptFontPath)
          .fillColor('black')
          .fontSize(24)
          .text('ETHIO STUDY', 65, doc.page.height - 160);
      } else {
        doc
          .font('Times-BoldItalic')
          .fontSize(20)
          .fillColor('black')
          .text('ETHIO STUDY', 65, doc.page.height - 115);
      }

      // doc.font('Helvetica-Bold')
      //    .fontSize(11)
      //    .fillColor('black')
      //    .text('', 60, doc.page.height - 85);

      doc
        .fontSize(10)
        .fillColor('#c41e3a')
        .text('COMPANY', 65, doc.page.height - 100);

      // Right Signature - Script font
      const rightSigFontPath = path.join(
        process.cwd(),
        'fonts',
        'signature-right.ttf',
      );
      const rightSigX = doc.page.width - 200;

      if (fs.existsSync(rightSigFontPath)) {
        doc
          .font(rightSigFontPath)
          .fillColor('black')
          .fontSize(24)
          .text(teacherName.toUpperCase(), rightSigX, doc.page.height - 100);
      } else if (fs.existsSync(scriptFontPath)) {
        doc
          .font(scriptFontPath)
          .fillColor('black')
          .fontSize(24)
          .text(teacherName.toUpperCase(), rightSigX, doc.page.height - 100);
      } else {
        doc
          .font('Times-BoldItalic')
          .fontSize(20)
          .fillColor('black')
          .text(teacherName.toUpperCase(), rightSigX, doc.page.height - 100);
      }

      // doc.font('Helvetica-Bold')
      //    .fontSize(11)
      //    .fillColor('black')
      //    .text(teacherName.toUpperCase(), rightSigX, doc.page.height - 85);

      doc
        .fontSize(10)
        .fillColor('#c41e3a')
        .text('INSTRUCTOR', rightSigX, doc.page.height - 70);

      doc.end();
      stream.on('finish', () => resolve());
      stream.on('error', (err) => reject(err));
    });

    await this.prisma.certificate.create({
      data: {
        id: certificateId,
        enrollmentId,
        filePath: `/uploads/certificates/${fileName}`,
      },
    });

    return {
      certificateId,
      studentName,
      courseName: enrollment.course.title,
      completionDate,
      certificateUrl: `/uploads/certificates/${fileName}`,
    };
  }
}
