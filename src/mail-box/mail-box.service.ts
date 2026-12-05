import { ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { encrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import { CreateMailBoxDto } from './dto/create-mail-box.dto';
import { CreateMailBoxFilterDto } from './dto/create-mail-box-filter.dto';
import { MailBoxFilterEntity } from './entities/mail-box-filter.entity';
import { MailBoxEntity } from './entities/mail-box.entity';

const filterSelect = {
  id: true,
  mailBoxId: true,
  label: true,
  senderAddress: true,
  attachmentPattern: true,
  createdAt: true,
  updatedAt: true,
} as const;

const mailBoxSelect = {
  id: true,
  email: true,
  imapHost: true,
  imapPort: true,
  imapTls: true,
  status: true,
  lastSyncAt: true,
  lastSyncError: true,
  emailsTotal: true,
  lastSyncEmailsNew: true,
  filters: { select: filterSelect, orderBy: { createdAt: 'asc' as const } },
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class MailBoxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  async create(jwtPayload: CognitoJwtPayload, dto: CreateMailBoxDto): Promise<MailBoxEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const mailBox = await this.prisma.mailBox.create({
      data: {
        userId: user.id,
        email: dto.email,
        imapHost: dto.imapHost,
        imapPort: dto.imapPort ?? 993,
        imapTls: dto.imapTls ?? true,
        encryptedPassword: encrypt(dto.password),
      },
      select: mailBoxSelect,
    });

    await this.telegram.notify(user.id, `📬 Casella ${dto.email} aggiunta con successo`);

    return mailBox;
  }

  async findAll(jwtPayload: CognitoJwtPayload): Promise<MailBoxEntity[]> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    return this.prisma.mailBox.findMany({
      where: { userId: user.id },
      select: mailBoxSelect,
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

    await this.telegram.notify(user.id, `🗑️ Casella ${mailBox.email} rimossa`);
  }

  async addFilter(
    jwtPayload: CognitoJwtPayload,
    mailBoxId: string,
    dto: CreateMailBoxFilterDto,
  ): Promise<MailBoxFilterEntity> {
    const user = await this.assertOwnership(jwtPayload, mailBoxId);

    const filter = await this.prisma.mailBoxFilter.create({
      data: {
        mailBoxId,
        label: dto.label,
        senderAddress: dto.senderAddress,
        attachmentPattern: dto.attachmentPattern ?? null,
      },
      select: filterSelect,
    });

    const mailBox = await this.prisma.mailBox.findUniqueOrThrow({ where: { id: mailBoxId } });
    await this.telegram.notify(user.id, `🔍 Filtro "${dto.label}" aggiunto su ${mailBox.email}`);

    return filter;
  }

  async removeFilter(jwtPayload: CognitoJwtPayload, mailBoxId: string, filterId: string): Promise<void> {
    const user = await this.assertOwnership(jwtPayload, mailBoxId);

    const filter = await this.prisma.mailBoxFilter.findUnique({ where: { id: filterId } });
    if (!filter) throw new NotFoundException('Filter not found');
    if (filter.mailBoxId !== mailBoxId) throw new ForbiddenException();

    await this.prisma.mailBoxFilter.delete({ where: { id: filterId } });

    await this.telegram.notify(user.id, `❌ Filtro "${filter.label}" rimosso`);
  }

  private async assertOwnership(jwtPayload: CognitoJwtPayload, mailBoxId: string) {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const mailBox = await this.prisma.mailBox.findUnique({ where: { id: mailBoxId } });
    if (!mailBox) throw new NotFoundException('Mail box not found');
    if (mailBox.userId !== user.id) throw new ForbiddenException();

    return user;
  }
}
