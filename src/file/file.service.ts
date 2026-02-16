import { Injectable, BadRequestException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

export enum FileType {
  IMAGE = 'images',
  VIDEO = 'videos',
  DOCUMENT = 'documents',
}

@Injectable()
export class FileService {
  private readonly baseUploadPath = path.join(process.cwd(), 'uploads');

  constructor() {
    // Ensure base directories exist
    Object.values(FileType).forEach((type) => {
      const dir = path.join(this.baseUploadPath, type);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    });
  }

  saveFile(file: Express.Multer.File, type: FileType): string {
    this.validateFile(file, type);

    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const filePath = path.join(this.baseUploadPath, type, fileName);

    fs.writeFileSync(filePath, file.buffer);

    // Return relative path for storage in DB
    return `/uploads/${type}/${fileName}`;
  }

  deleteFile(fileUrl: string) {
    const relativePath = fileUrl.replace('/uploads/', '');
    const fullPath = path.join(this.baseUploadPath, relativePath);

    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (e) {
        console.error(`Failed to delete file: ${fullPath}`, e);
      }
    }
  }

  private validateFile(file: Express.Multer.File, type: FileType) {
    const allowedMimeTypes = {
      [FileType.IMAGE]: ['image/jpeg', 'image/png'],
      [FileType.VIDEO]: ['video/mp4'],
      [FileType.DOCUMENT]: ['application/pdf'],
    };

    const maxSize = {
      [FileType.IMAGE]: 5 * 1024 * 1024, // 5MB
      [FileType.VIDEO]: 100 * 1024 * 1024, // 100MB
      [FileType.DOCUMENT]: 5 * 1024 * 1024, // 5MB
    };

    if (!allowedMimeTypes[type].includes(file.mimetype)) {
      throw new BadRequestException(`Invalid ${type} file type`);
    }

    if (file.size > maxSize[type]) {
      throw new BadRequestException(`${type} file is too large`);
    }
  }
}
