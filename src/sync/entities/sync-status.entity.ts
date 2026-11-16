import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MailBoxStatus } from '@prisma/client';

export class SyncStatusEntity {
  @ApiProperty({ example: 'clxyz123' })
  mailBoxId: string;

  @ApiProperty({ enum: MailBoxStatus })
  status: MailBoxStatus;

  @ApiPropertyOptional({ type: 'string', example: '2026-11-15T00:01:00.000Z', nullable: true })
  lastSyncAt: Date | null;

  @ApiPropertyOptional({ type: 'string', example: null, nullable: true })
  lastSyncError: string | null;

  @ApiProperty({ example: 4 })
  emailsFound: number;

  @ApiProperty({ example: 2 })
  emailsNew: number;
}
