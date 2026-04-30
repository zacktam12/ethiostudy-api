import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileController } from './file.controller';
import { FileService } from './file.service';
import { IStorageProvider } from './storage.interface';
import { StorageProviderFactory } from './storage.provider.factory';

@Global()
@Module({
  controllers: [FileController],
  providers: [
    {
      provide: IStorageProvider,
      useFactory: (config: ConfigService) =>
        StorageProviderFactory.create(config),
      inject: [ConfigService],
    },
    FileService,
  ],
  exports: [FileService, IStorageProvider],
})
export class FileModule {}
