import { Module } from '@nestjs/common';

import { SyncModule } from '../sync/sync.module';
import { TelegramModule } from '../telegram/telegram.module';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [SyncModule, TelegramModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
