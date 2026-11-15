import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { SyncService } from '../sync/sync.service';

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(private readonly syncService: SyncService) {}

  @Cron('1 0 * * *')
  async handleDailySync(): Promise<void> {
    this.logger.log('Daily sync started');
    await this.syncService.syncAllActive();
    this.logger.log('Daily sync completed');
  }
}
