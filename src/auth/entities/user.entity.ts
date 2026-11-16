import { ApiProperty } from '@nestjs/swagger';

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

  @ApiProperty({ type: 'string', example: '2026-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: 'string', example: '2026-01-01T00:00:00.000Z' })
  updatedAt: Date;
}
