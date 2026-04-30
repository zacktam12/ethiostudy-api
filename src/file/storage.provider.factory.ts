import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IStorageProvider } from './storage.interface';
import { LocalStorageProvider } from './local-storage.provider';
import { R2StorageProvider } from './r2-storage.provider';

@Injectable()
export class StorageProviderFactory {
  private static readonly logger = new Logger(StorageProviderFactory.name);

  static create(config: ConfigService): IStorageProvider {
    const storageType = config.get<string>('STORAGE_TYPE') || 'local';

    if (storageType === 'r2') {
      const accountId = config.get<string>('R2_ACCOUNT_ID');
      if (!accountId) {
        this.logger.warn('R2_ACCOUNT_ID not set — falling back to local storage');
        return new LocalStorageProvider();
      }
      this.logger.log('Using R2 storage');
      return new R2StorageProvider(config);
    }

    this.logger.log('Using local storage');
    return new LocalStorageProvider();
  }
}
