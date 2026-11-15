import { Module } from '@nestjs/common';

import { SyncModule } from '../sync/sync.module';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [SyncModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
