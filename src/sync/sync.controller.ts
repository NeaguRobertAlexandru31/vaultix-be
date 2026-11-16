import { Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { SyncStatusEntity } from './entities/sync-status.entity';
import { SyncService } from './sync.service';

// TODO: add ownership check — verify authenticated user owns the mailBox before sync/status

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post(':mailBoxId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger manual sync for a mail box' })
  @ApiResponse({ status: 200, description: 'Sync completed', type: SyncStatusEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Mail box not found' })
  async sync(@Param('mailBoxId') mailBoxId: string): Promise<SyncStatusEntity> {
    return this.syncService.syncMailBox(mailBoxId, true);
  }

  @Get(':mailBoxId/status')
  @ApiOperation({ summary: 'Get last sync status for a mail box' })
  @ApiResponse({ status: 200, description: 'Sync status', type: SyncStatusEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Mail box not found' })
  async status(@Param('mailBoxId') mailBoxId: string): Promise<SyncStatusEntity> {
    return this.syncService.getSyncStatus(mailBoxId);
  }
}
