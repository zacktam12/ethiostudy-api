import { Injectable } from '@nestjs/common';
import { IStorageProvider } from './storage.interface';
import { FileType } from './multer.config';
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  async uploadFile(file: Express.Multer.File, type: FileType): Promise<string> {
    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const dest = path.join(process.cwd(), 'uploads', type);

    if (!existsSync(dest)) {
      mkdirSync(dest, { recursive: true });
    }

    const fullPath = path.join(dest, fileName);
    writeFileSync(fullPath, file.buffer);
    return this.getFileKey(fileName, type);
  }

  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    type: FileType,
    _contentType: string,
  ): Promise<string> {
    const dest = path.join(process.cwd(), 'uploads', type);

    if (!existsSync(dest)) {
      mkdirSync(dest, { recursive: true });
    }

    const fullPath = path.join(dest, fileName);
    writeFileSync(fullPath, buffer);
    return this.getFileKey(fileName, type);
  }

  async deleteFile(key: string): Promise<void> {
    if (!key) return;

    // key is like "avatars/xxx.jpg" — map to "uploads/avatars/xxx.jpg"
    const relativePath = key.startsWith('/') ? key.substring(1) : `uploads/${key}`;
    const fullPath = path.join(process.cwd(), relativePath);

    try {
      if (existsSync(fullPath)) {
        unlinkSync(fullPath);
      }
    } catch (e) {
      console.error(
        `[LocalStorageProvider] Failed to delete file at ${fullPath}`,
        e,
      );
    }
  }

  getFileKey(fileName: string, type: FileType): string {
    return `${type}/${fileName}`;
  }

  resolveUrl(storedPath: string | null): string | null {
    if (!storedPath) return null;

    // Extract key from any format
    let key = storedPath;
    if (storedPath.startsWith('/uploads/')) {
      key = storedPath.replace('/uploads/', '');
    } else if (storedPath.startsWith('http')) {
      // Legacy full URL — extract path after domain
      try {
        const url = new URL(storedPath);
        key = url.pathname.replace(/^\/uploads\//, '').replace(/^\//, '');
      } catch {
        key = storedPath;
      }
    }

    return `/uploads/${key}`;
  }
}
