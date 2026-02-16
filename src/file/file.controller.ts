import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Param,
  Get,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { FileService, FileType } from './file.service';
import { multerOptions } from './multer/multer.option';
import path from 'path';
// import { multerOptions } from './multer.options';
import * as fs from 'fs';


@Controller('files')
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @Post('upload/:type')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  uploadFile(
    @Param('type') type: FileType,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!Object.values(FileType).includes(type)) {
      throw new NotFoundException('Invalid file type');
    }
    const url = this.fileService.saveFile(file, type);
    return { success: true, fileUrl: url };
  }

  @Get(':type/:filename')
  serveFile(
    @Param('type') type: FileType,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const filePath = `/uploads/${type}/${filename}`;
    const fullPath = path.join(process.cwd(), filePath);
    if (!fs.existsSync(fullPath)) throw new NotFoundException('File not found');

    // Set correct MIME type
    const mimeTypes = {
      images: 'image/jpeg',
      videos: 'video/mp4',
      documents: 'application/pdf',
    };
    res.setHeader('Content-Type', mimeTypes[type]);
    res.sendFile(fullPath);
  }
}
