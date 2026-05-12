import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { IStorageProvider } from './storage.interface';
import { FileType } from './multer.config';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class R2StorageProvider implements IStorageProvider {
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;
  private readonly logger = new Logger(R2StorageProvider.name);

  constructor(private config: ConfigService) {
    const accountId = this.config.get<string>('R2_ACCOUNT_ID');
    this.bucket = this.config.get<string>('R2_BUCKET_NAME') || 'ethiostudy';
    this.publicUrl =
      this.config.get<string>('R2_PUBLIC_URL') ||
      `https://${accountId}.r2.cloudflarestorage.com/${this.bucket}`;

    this.s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: this.config.get<string>('R2_ACCESS_KEY_ID') || '',
        secretAccessKey: this.config.get<string>('R2_SECRET_ACCESS_KEY') || '',
      },
    });

    this.logger.log(`R2 public URL: ${this.publicUrl}`);
  }

  async uploadFile(file: Express.Multer.File, type: FileType): Promise<string> {
    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const key = `${type}/${fileName}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ContentLength: file.buffer.length,
      }),
    );

    this.logger.log(`Uploaded ${key} to R2`);
    return this.getFileKey(fileName, type);
  }

  async uploadBuffer(
    buffer: Buffer,
    fileName: string,
    type: FileType,
    contentType: string,
  ): Promise<string> {
    const key = `${type}/${fileName}`;

    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ContentLength: buffer.length,
      }),
    );

    this.logger.log(`Uploaded buffer ${key} to R2`);
    return this.getFileKey(fileName, type);
  }

  async deleteFile(key: string): Promise<void> {
    if (!key) return;

    // key is like "avatars/xxx.jpg" — use directly as S3 key
    // Also handle legacy full URLs and /uploads/ paths
    let s3Key: string;

    if (key.startsWith(this.publicUrl)) {
      s3Key = key.replace(`${this.publicUrl}/`, '');
    } else if (key.startsWith('/uploads/')) {
      s3Key = key.replace('/uploads/', '');
    } else {
      s3Key = key;
    }

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: s3Key,
        }),
      );
      this.logger.log(`Deleted ${s3Key} from R2`);
    } catch (e) {
      this.logger.error(`Failed to delete ${s3Key} from R2`, e);
    }
  }

  getFileKey(fileName: string, type: FileType): string {
    return `${type}/${fileName}`;
  }

  resolveUrl(storedPath: string | null): string | null {
    if (!storedPath) return null;

    // If it's already a full URL (external like Google or already resolved R2)
    if (storedPath.startsWith('http')) {
      // If it's already an R2 URL, return as is (to avoid double prefixing if called twice)
      if (storedPath.startsWith(this.publicUrl)) {
        return storedPath;
      }
      // If it's an external URL (like Google user picture), return as is
      return storedPath;
    }

    // Extract key from any format
    let key = storedPath;
    if (storedPath.startsWith('/uploads/')) {
      key = storedPath.replace('/uploads/', '');
    }

    // Ensure we don't have leading slashes in the key
    key = key.replace(/^\//, '');

    return `${this.publicUrl}/${key}`;
  }
}
