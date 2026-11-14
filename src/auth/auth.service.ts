import { BadRequestException, Injectable } from '@nestjs/common';
import { User } from '@prisma/client';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async syncUser(payload: CognitoJwtPayload): Promise<User> {
    if (!payload.email) {
      throw new BadRequestException('Token must contain email claim — use idToken, not accessToken');
    }

    const username = payload['cognito:username'] ?? payload.email;

    return this.prisma.user.upsert({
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
  }

  async getMe(payload: CognitoJwtPayload): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { cognitoSub: payload.sub },
    });
  }
}
