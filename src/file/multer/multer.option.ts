
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { memoryStorage } from 'multer';

export const multerOptions: MulterOptions = {
  storage: memoryStorage(), // store in memory first
  limits: {
    fileSize: 100 * 1024 * 1024, // max 100MB (enforced per type in service)
  },
  fileFilter: (req, file, cb) => {
    cb(null, true); // We'll validate in service
  },
};
