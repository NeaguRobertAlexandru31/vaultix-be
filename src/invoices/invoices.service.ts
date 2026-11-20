import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { InvoiceEntity, InvoiceUrlEntity } from './entities/invoice.entity';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
  ) {}

  async findAll(jwtPayload: CognitoJwtPayload): Promise<InvoiceEntity[]> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const attachments = await this.prisma.attachment.findMany({
      where: {
        s3Key: { not: null },
        email: { mailBox: { userId: user.id } },
      },
      include: {
        email: {
          select: {
            subject: true,
            rawFrom: true,
            sentAt: true,
            mailBox: { select: { id: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return attachments.map(a => ({
      id: a.id,
      s3Key: a.s3Key!,
      filename: a.filename,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      subject: a.email.subject,
      rawFrom: a.email.rawFrom,
      mailBoxEmail: a.email.mailBox.email,
      mailBoxId: a.email.mailBox.id,
      sentAt: a.email.sentAt,
      createdAt: a.createdAt,
    }));
  }

  async getUrl(jwtPayload: CognitoJwtPayload, attachmentId: string): Promise<InvoiceUrlEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { email: { select: { mailBox: { select: { userId: true } } } } },
    });

    if (!attachment || !attachment.s3Key) throw new NotFoundException('Invoice not found');
    if (attachment.email.mailBox.userId !== user.id) throw new NotFoundException('Invoice not found');

    const expiresInSeconds = 3600;
    const url = await this.s3.getPresignedUrl(attachment.s3Key, expiresInSeconds);
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    return { url, expiresAt };
  }
}
