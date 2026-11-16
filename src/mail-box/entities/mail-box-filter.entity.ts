import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MailBoxFilterEntity {
  @ApiProperty({ example: 'clxyz123' })
  id: string;

  @ApiProperty({ example: 'clmailbox456' })
  mailBoxId: string;

  @ApiProperty({ example: 'Pulsee' })
  label: string;

  @ApiProperty({ example: 'bollette@pulsee.it' })
  senderAddress: string;

  @ApiPropertyOptional({ type: 'string', example: '(fattura|bolletta).*\\.pdf$', nullable: true })
  attachmentPattern: string | null;

  @ApiProperty({ type: 'string', example: '2026-11-15T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: 'string', example: '2026-11-15T10:00:00.000Z' })
  updatedAt: Date;
}
