import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Param,
  Get,
  Res,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { FileService } from './file.service';
import { getMulterOptions, FileType } from './multer.config';
import * as path from 'path';
import * as fs from 'fs';

@Controller('files')
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @Post('upload/images')
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.IMAGE)))
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    return this.handleUpload(file, FileType.IMAGE);
  }

  @Post('upload/videos')
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.VIDEO)))
  uploadVideo(@UploadedFile() file: Express.Multer.File) {
    return this.handleUpload(file, FileType.VIDEO);
  }

  @Post('upload/documents')
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.DOCUMENT)))
  uploadDocument(@UploadedFile() file: Express.Multer.File) {
    return this.handleUpload(file, FileType.DOCUMENT);
  }

  @Post('upload/avatars')
  @UseInterceptors(FileInterceptor('file', getMulterOptions(FileType.AVATAR)))
  uploadAvatar(@UploadedFile() file: Express.Multer.File) {
    return this.handleUpload(file, FileType.AVATAR);
  }

  private async handleUpload(file: Express.Multer.File, type: FileType) {
    if (!file) {
      throw new BadRequestException(
        'No file uploaded or file rejected by filter (Check file size and type)',
      );
    }

    const key = await this.fileService.uploadFile(file, type);
    const url = this.fileService.resolveUrl(key!);
    return { success: true, fileUrl: url };
  }

  @Get(':type/:filename')
  serveFile(
    @Param('type') type: FileType,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const key = this.fileService.getFileKey(filename, type);
    const url = this.fileService.resolveUrl(key!);
    if (!url) throw new NotFoundException('File not found');

    // If URL starts with /uploads/ it's local — serve from disk
    if (url.startsWith('/uploads/')) {
      const fullPath = path.join(process.cwd(), url);
      if (!fs.existsSync(fullPath)) throw new NotFoundException('File not found');

      const mimeTypes = {
        images: 'image/jpeg',
        videos: 'video/mp4',
        documents: 'application/pdf',
      };
      res.setHeader('Content-Type', mimeTypes[type]);
      return res.sendFile(fullPath);
    }

    // R2 URL — redirect to the public URL
    return res.redirect(url);
  }
}
