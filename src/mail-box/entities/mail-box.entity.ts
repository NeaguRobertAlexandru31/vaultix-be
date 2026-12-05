import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MailBoxStatus } from '@prisma/client';

import { MailBoxFilterEntity } from './mail-box-filter.entity';

export class MailBoxEntity {
  @ApiProperty({ example: 'clxyz123' })
  id: string;

  @ApiProperty({ example: 'rob@esempio.it' })
  email: string;

  @ApiProperty({ example: 'imap.gmail.com' })
  imapHost: string;

  @ApiProperty({ example: 993 })
  imapPort: number;

  @ApiProperty({ example: true })
  imapTls: boolean;

  @ApiProperty({ enum: MailBoxStatus, example: MailBoxStatus.PENDING })
  status: MailBoxStatus;

  @ApiPropertyOptional({ type: 'string', example: '2026-11-14T23:01:00.000Z', nullable: true })
  lastSyncAt: Date | null;

  @ApiPropertyOptional({ type: 'string', example: null, nullable: true })
  lastSyncError: string | null;

  @ApiProperty({ example: 142 })
  emailsTotal: number;

  @ApiProperty({ example: 5 })
  lastSyncEmailsNew: number;

  @ApiProperty({ type: [MailBoxFilterEntity] })
  filters: MailBoxFilterEntity[];

  @ApiProperty({ type: 'string', example: '2026-11-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: 'string', example: '2026-11-15T10:00:00.000Z' })
  updatedAt: Date;
}
