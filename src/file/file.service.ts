import { Injectable } from '@nestjs/common';
import * as fs from 'fs/promises';
import { existsSync } from 'fs';
import * as path from 'path';

@Injectable()
export class FileService {
  /**
   * Generates the public accessible URL path.
   * Ex: /uploads/videos/1234-5678.mp4
   */
  getFileUrl(fileName: string, type: string): string | null {
    if (!fileName) return null;
    return `/uploads/${type}/${fileName}`;
  }

  /**
   * Safely deletes a file from the server asynchronously to avoid blocking the event loop.
   * @param fileUrl The relative URL stored in the DB (e.g., /uploads/videos/123.mp4)
   */
  async deleteFile(fileUrl: string): Promise<void> {
    if (!fileUrl) return;

    // Clean up path: e.g., /uploads/videos/file.mp4 -> uploads/videos/file.mp4
    const relativePath = fileUrl.startsWith('/')
      ? fileUrl.substring(1)
      : fileUrl;
    const fullPath = path.join(process.cwd(), relativePath);

    try {
      if (existsSync(fullPath)) {
        await fs.unlink(fullPath);
      }
    } catch (e) {
      console.error(`[FileService] Failed to delete file at ${fullPath}`, e);
      // We log but don't throw, to prevent breaking the main transaction
    }
  }
}
