import { ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { MailBox } from '@prisma/client';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { encrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMailBoxDto } from './dto/create-mail-box.dto';
import { MailBoxEntity } from './entities/mail-box.entity';

@Injectable()
export class MailBoxService {
  constructor(private readonly prisma: PrismaService) {}

  async create(jwtPayload: CognitoJwtPayload, dto: CreateMailBoxDto): Promise<MailBoxEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    return this.prisma.mailBox.create({
      data: {
        userId: user.id,
        email: dto.email,
        imapHost: dto.imapHost,
        imapPort: dto.imapPort ?? 993,
        imapTls: dto.imapTls ?? true,
        encryptedPassword: encrypt(dto.password),
      },
      select: this.safeSelect(),
    });
  }

  async findAll(jwtPayload: CognitoJwtPayload): Promise<MailBoxEntity[]> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    return this.prisma.mailBox.findMany({
      where: { userId: user.id },
      select: this.safeSelect(),
      orderBy: { createdAt: 'asc' },
    });
  }

  async remove(jwtPayload: CognitoJwtPayload, id: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const mailBox = await this.prisma.mailBox.findUnique({ where: { id } });
    if (!mailBox) throw new NotFoundException('Mail box not found');
    if (mailBox.userId !== user.id) throw new ForbiddenException();

    await this.prisma.mailBox.delete({ where: { id } });
  }

  private safeSelect(): Record<keyof Omit<MailBox, 'encryptedPassword' | 'userId'>, true> {
    return {
      id: true,
      email: true,
      imapHost: true,
      imapPort: true,
      imapTls: true,
      status: true,
      lastSyncAt: true,
      lastSyncError: true,
      createdAt: true,
      updatedAt: true,
    };
  }
}
