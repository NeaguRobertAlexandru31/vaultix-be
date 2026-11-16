import { BadRequestException, Injectable } from '@nestjs/common';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { decrypt, encrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserEntity } from './entities/user.entity';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async syncUser(payload: CognitoJwtPayload): Promise<UserEntity> {
    if (!payload.email) {
      throw new BadRequestException('Token must contain email claim — use idToken, not accessToken');
    }

    const username = payload['cognito:username'] ?? payload.email;

    const user = await this.prisma.user.upsert({
      where: { cognitoSub: payload.sub },
      update: {
        email: payload.email,
        emailVerified: payload.email_verified ?? false,
        username,
      },
      create: {
        cognitoSub: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified ?? false,
        username,
      },
    });

    return this.toEntity(user);
  }

  async getMe(payload: CognitoJwtPayload): Promise<UserEntity | null> {
    const user = await this.prisma.user.findUnique({
      where: { cognitoSub: payload.sub },
    });

    if (!user) return null;
    return this.toEntity(user);
  }

  async unlinkTelegram(payload: CognitoJwtPayload): Promise<UserEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: payload.sub } });
    if (!user) throw new BadRequestException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { encryptedTelegramChatId: null, telegramLinked: false },
    });

    return this.toEntity(updated);
  }

  async getUserByJwt(payload: CognitoJwtPayload) {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: payload.sub } });
    if (!user) throw new BadRequestException('User not found');
    return user;
  }

  async updateProfile(payload: CognitoJwtPayload, dto: UpdateProfileDto): Promise<UserEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: payload.sub } });
    if (!user) throw new BadRequestException('User not found');

    const data: Record<string, unknown> = {};

    if (dto.phoneNumber !== undefined) {
      data.encryptedPhoneNumber = dto.phoneNumber ? encrypt(dto.phoneNumber) : null;
    }

    if (dto.notificationsEnabled !== undefined) {
      data.notificationsEnabled = dto.notificationsEnabled;
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data,
    });

    return this.toEntity(updated);
  }

  private toEntity(user: {
    id: string;
    cognitoSub: string;
    email: string;
    username: string;
    emailVerified: boolean;
    encryptedPhoneNumber: string | null;
    telegramLinked: boolean;
    notificationsEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): UserEntity {
    return {
      id: user.id,
      cognitoSub: user.cognitoSub,
      email: user.email,
      username: user.username,
      emailVerified: user.emailVerified,
      phoneNumber: user.encryptedPhoneNumber ? decrypt(user.encryptedPhoneNumber) : null,
      telegramLinked: user.telegramLinked,
      notificationsEnabled: user.notificationsEnabled,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
