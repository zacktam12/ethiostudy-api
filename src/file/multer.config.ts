import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

export enum FileType {
  IMAGE = 'images',
  VIDEO = 'videos',
  DOCUMENT = 'documents',
  AVATAR = 'avatars',
  VERIFICATION = 'verifications',
}

const limits = {
  [FileType.IMAGE]: 5 * 1024 * 1024, // 5MB
  [FileType.AVATAR]: 5 * 1024 * 1024, // 5MB
  [FileType.VERIFICATION]: 10 * 1024 * 1024, // 10MB
  [FileType.DOCUMENT]: 10 * 1024 * 1024, // 10MB
  [FileType.VIDEO]: 150 * 1024 * 1024, // 150MB
};

// Acceptable mime types per category
const mimeTypes: Record<string, RegExp> = {
  [FileType.IMAGE]: /^image\/(jpeg|png|jpg|webp)$/,
  [FileType.AVATAR]: /^image\/(jpeg|png|jpg|webp)$/,
  [FileType.VERIFICATION]: /^image\/(jpeg|png|jpg)$|^application\/pdf$/,
  [FileType.DOCUMENT]:
    /^application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/,
  [FileType.VIDEO]: /^video\/(mp4|x-m4v|quicktime|webm)$/,
};

export const getMulterOptions = (type: FileType): MulterOptions => {
  return {
    storage: diskStorage({
      destination: (req, file, cb) => {
        // Construct the path: e.g., /uploads/videos/
        const dest = join(process.cwd(), 'uploads', type);

        // Ensure directory exists synchronously (only runs once per request when file streams in)
        if (!existsSync(dest)) {
          mkdirSync(dest, { recursive: true });
        }
        cb(null, dest);
      },
      filename: (req, file, cb) => {
        // Generate a secure unique filename
        const ext = extname(file.originalname);
        const fileName = `${randomUUID()}${ext}`;
        cb(null, fileName);
      },
    }),
    limits: {
      fileSize: limits[type] || 5 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
      // Reject file immediately if MIME type does not match
      if (!file.mimetype.match(mimeTypes[type])) {
        return cb(
          new BadRequestException(
            `Invalid file type. Only accepted formats for ${type} are allowed.`,
          ),
          false,
        );
      }
      cb(null, true);
    },
  };
};
