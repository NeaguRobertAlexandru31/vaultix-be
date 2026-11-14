import { Controller, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { AuthService } from './auth.service';
import { UserEntity } from './entities/user.entity';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sync')
  @ApiOperation({ summary: 'Sync Cognito user to DB (call after first login)' })
  @ApiResponse({ status: 201, description: 'User synced', type: UserEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async sync(@Req() req: AuthenticatedRequest): Promise<User> {
    return this.authService.syncUser(req.user);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Current user', type: UserEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async me(@Req() req: AuthenticatedRequest): Promise<User | null> {
    return this.authService.getMe(req.user);
  }
}
