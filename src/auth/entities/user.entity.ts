import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserEntity {
  @ApiProperty({ example: 'clxyz123abc', description: 'Unique user ID (cuid)' })
  id: string;

  @ApiProperty({ example: 'eu-north-1:abc123', description: 'Cognito sub (unique identifier)' })
  cognitoSub: string;

  @ApiProperty({ example: 'mario@example.com' })
  email: string;

  @ApiProperty({ example: 'mario.rossi' })
  username: string;

  @ApiProperty({ example: true })
  emailVerified: boolean;

  @ApiPropertyOptional({ type: 'string', nullable: true, example: '+393401234567', description: 'Phone number in E.164 format (decrypted)' })
  phoneNumber?: string | null;

  @ApiProperty({ example: false, description: 'Whether Telegram is linked' })
  telegramLinked: boolean;

  @ApiProperty({ example: true, description: 'Whether Telegram notifications are enabled' })
  notificationsEnabled: boolean;

  @ApiProperty({ type: 'string', example: '2026-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: 'string', example: '2026-01-01T00:00:00.000Z' })
  updatedAt: Date;
}
