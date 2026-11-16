import { Body, Controller, Delete, Get, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { TelegramService } from '../telegram/telegram.service';
import { AuthService } from './auth.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { TelegramLinkTokenEntity } from './entities/telegram-link-token.entity';
import { UserEntity } from './entities/user.entity';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly telegramService: TelegramService,
  ) {}

  @Post('sync')
  @ApiOperation({ summary: 'Sync Cognito user to DB (call after first login)' })
  @ApiResponse({ status: 201, description: 'User synced', type: UserEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async sync(@Req() req: AuthenticatedRequest): Promise<UserEntity> {
    return this.authService.syncUser(req.user);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'Current user', type: UserEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async me(@Req() req: AuthenticatedRequest): Promise<UserEntity | null> {
    return this.authService.getMe(req.user);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update user profile (phone number, notification preferences)' })
  @ApiBody({ type: UpdateProfileDto })
  @ApiResponse({ status: 200, description: 'Profile updated', type: UserEntity })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserEntity> {
    return this.authService.updateProfile(req.user, dto);
  }

  @Delete('telegram/unlink')
  @ApiOperation({ summary: 'Unlink Telegram from the current user' })
  @ApiResponse({ status: 200, description: 'Telegram unlinked', type: UserEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async unlinkTelegram(@Req() req: AuthenticatedRequest): Promise<UserEntity> {
    return this.authService.unlinkTelegram(req.user);
  }

  @Post('telegram/link-token')
  @ApiOperation({ summary: 'Generate a Telegram linking QR token (valid 10 min)' })
  @ApiResponse({ status: 201, description: 'Token generated', type: TelegramLinkTokenEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async generateTelegramLinkToken(
    @Req() req: AuthenticatedRequest,
  ): Promise<TelegramLinkTokenEntity> {
    const user = await this.authService.getUserByJwt(req.user);
    const { token, deepLink } = await this.telegramService.generateLinkToken(user.id);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    return { token, deepLink, expiresAt };
  }
}
