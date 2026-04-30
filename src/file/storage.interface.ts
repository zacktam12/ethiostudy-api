import { FileType } from './multer.config';

export const IStorageProvider = 'IStorageProvider';

export interface IStorageProvider {
  /**
   * Upload a file received via HTTP (multer).
   * Returns the storage key (e.g. "avatars/xxx.jpg").
   */
  uploadFile(file: Express.Multer.File, type: FileType): Promise<string>;

  /**
   * Upload a raw buffer (e.g. generated PDF certificate).
   * Returns the storage key (e.g. "certificates/xxx.pdf").
   */
  uploadBuffer(
    buffer: Buffer,
    fileName: string,
    type: FileType,
    contentType: string,
  ): Promise<string>;

  /**
   * Delete a file by its storage key.
   */
  deleteFile(key: string): Promise<void>;

  /**
   * Build the storage key for a file given its filename and type.
   */
  getFileKey(fileName: string, type: FileType): string;

  /**
   * Resolve a storage key (or legacy URL) to a full accessible URL.
   * Handles backward compatibility with old full-URL records.
   */
  resolveUrl(storedPath: string | null): string | null;
}
