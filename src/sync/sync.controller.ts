import { Controller, ForbiddenException, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SyncStatusEntity } from './entities/sync-status.entity';
import { SyncService } from './sync.service';

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class SyncController {
  constructor(
    private readonly syncService: SyncService,
    private readonly prisma: PrismaService,
  ) {}

  @Post(':mailBoxId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger manual sync for a mail box' })
  @ApiResponse({ status: 200, description: 'Sync completed', type: SyncStatusEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Mail box not found' })
  async sync(
    @Req() req: AuthenticatedRequest,
    @Param('mailBoxId') mailBoxId: string,
  ): Promise<SyncStatusEntity> {
    await this.assertOwnership(req, mailBoxId);
    return this.syncService.syncMailBox(mailBoxId, true);
  }

  @Get(':mailBoxId/status')
  @ApiOperation({ summary: 'Get last sync status for a mail box' })
  @ApiResponse({ status: 200, description: 'Sync status', type: SyncStatusEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Mail box not found' })
  async status(
    @Req() req: AuthenticatedRequest,
    @Param('mailBoxId') mailBoxId: string,
  ): Promise<SyncStatusEntity> {
    await this.assertOwnership(req, mailBoxId);
    return this.syncService.getSyncStatus(mailBoxId);
  }

  private async assertOwnership(req: AuthenticatedRequest, mailBoxId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: req.user.sub } });
    if (!user) throw new ForbiddenException();
    const mailBox = await this.prisma.mailBox.findUnique({ where: { id: mailBoxId } });
    if (!mailBox) return; // NotFoundException verrà lanciata dal SyncService
    if (mailBox.userId !== user.id) throw new ForbiddenException();
  }
}
