import { Injectable, Inject } from '@nestjs/common';
import { IStorageProvider } from './storage.interface';
import { FileType } from './multer.config';

@Injectable()
export class FileService {
  constructor(
    @Inject(IStorageProvider) private readonly storage: IStorageProvider,
  ) {}

  /**
   * Upload a file received via HTTP (multer).
   * Returns the storage key (e.g. "avatars/xxx.jpg").
   */
  async uploadFile(file: Express.Multer.File, type: FileType): Promise<string | null> {
    if (!file) return null;
    return this.storage.uploadFile(file, type);
  }

  /**
   * Upload a raw buffer (e.g. generated PDF certificate).
   * Returns the storage key (e.g. "certificates/xxx.pdf").
   */
  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    type: FileType,
    contentType: string,
  ): Promise<string> {
    return this.storage.uploadBuffer(buffer, fileName, type, contentType);
  }

  /**
   * Build the storage key for a file given its filename and type.
   */
  getFileKey(fileName: string, type: FileType): string | null {
    if (!fileName) return null;
    return this.storage.getFileKey(fileName, type);
  }

  /**
   * Resolve a storage key (or legacy URL) to a full accessible URL.
   * Handles backward compatibility with old full-URL records.
   */
  resolveUrl(storedPath: string | null): string | null {
    if (!storedPath) return null;
    return this.storage.resolveUrl(storedPath);
  }

  /**
   * Deletes a file by its storage key.
   */
  async deleteFile(key: string): Promise<void> {
    if (!key) return;
    return this.storage.deleteFile(key);
  }
}
