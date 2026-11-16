import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { AuthService } from './auth.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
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
}
