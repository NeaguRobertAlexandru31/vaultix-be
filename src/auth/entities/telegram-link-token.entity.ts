import { ApiProperty } from '@nestjs/swagger';

export class TelegramLinkTokenEntity {
  @ApiProperty({ example: 'a1b2c3d4e5f6...', description: '32-char hex token' })
  token: string;

  @ApiProperty({ example: 'https://t.me/VaultixBot?start=a1b2c3d4e5f6' })
  deepLink: string;

  @ApiProperty({ type: 'string', example: '2026-11-16T21:00:00.000Z', description: 'Token expiry (10 min)' })
  expiresAt: Date;
}
