import { memoryStorage } from 'multer';
import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

export enum FileType {
  IMAGE = 'images',
  VIDEO = 'videos',
  DOCUMENT = 'documents',
  AVATAR = 'avatars',
  VERIFICATION = 'verifications',
  COURSE = 'courses',
  CERTIFICATE = 'certificates',
}

const limits = {
  [FileType.IMAGE]: 5 * 1024 * 1024, // 5MB
  [FileType.AVATAR]: 5 * 1024 * 1024, // 5MB
  [FileType.VERIFICATION]: 10 * 1024 * 1024, // 10MB
  [FileType.DOCUMENT]: 10 * 1024 * 1024, // 10MB
  [FileType.VIDEO]: 150 * 1024 * 1024, // 150MB
  [FileType.COURSE]: 150 * 1024 * 1024, // 150MB
  [FileType.CERTIFICATE]: 10 * 1024 * 1024, // 10MB
};

// Acceptable mime types per category
const mimeTypes: Record<string, RegExp> = {
  [FileType.IMAGE]: /^image\/(jpeg|png|jpg|webp)$/,
  [FileType.AVATAR]: /^image\/(jpeg|png|jpg|webp)$/,
  [FileType.VERIFICATION]: /^image\/(jpeg|png|jpg)$|^application\/pdf$/,
  [FileType.DOCUMENT]:
    /^application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/,
  [FileType.VIDEO]: /^video\/(mp4|x-m4v|quicktime|webm)$/,
  [FileType.COURSE]: /^image\/(jpeg|png|jpg|webp)$|^video\/(mp4|x-m4v|quicktime|webm)$/,
  [FileType.CERTIFICATE]: /^application\/pdf$/,
};

// Always use memoryStorage so file.buffer is available.
// LocalStorageProvider handles writing to disk when in local mode.
// This avoids the issue where diskStorage was always selected because
// env vars aren't loaded at decorator evaluation time.
export const getMulterOptions = (type: FileType): MulterOptions => {
  return {
    storage: memoryStorage(),
    limits: {
      fileSize: limits[type] || 5 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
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
