import { Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';

import { CognitoJwtPayload } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { TextractService } from './textract.service';
import { InvoiceEntity, InvoiceUrlEntity, OcrResultEntity } from './entities/invoice.entity';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly textract: TextractService,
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

  // Avvia l'OCR in modo fire-and-forget: risponde subito 202, Textract lavora in background.
  // Il client deve interrogare GET /invoices/:id/ocr per conoscere il risultato.
  async scan(jwtPayload: CognitoJwtPayload, attachmentId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: { email: { select: { mailBox: { select: { userId: true } } } } },
    });

    if (!attachment || !attachment.s3Key) throw new NotFoundException('Invoice not found');
    if (attachment.email.mailBox.userId !== user.id) throw new NotFoundException('Invoice not found');

    // Mette immediatamente lo status a SCANNING — il client può iniziare il polling
    await this.prisma.attachment.update({
      where: { id: attachmentId },
      data: { scanStatus: 'SCANNING' },
    });

    // .then().catch() senza await: la promise non blocca la risposta HTTP al client.
    // Textract impiega 10-90 secondi — sarebbe un timeout se aspettassimo qui.
    this.textract.analyzeExpense(attachment.s3Key).then(async ({ fields, rawResponse }) => {
      // upsert: se l'utente ha già scansionato questa fattura, sovrascrive il risultato precedente
      await this.prisma.ocrResult.upsert({
        where: { attachmentId },
        create: { attachmentId, fields: fields as object[], rawResponse: rawResponse as object },
        update: { fields: fields as object[], rawResponse: rawResponse as object },
      });
      await this.prisma.attachment.update({
        where: { id: attachmentId },
        data: { scanStatus: 'DONE' },
      });
    }).catch(async (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      new Logger('InvoicesService').error(`Textract failed for ${attachmentId}: ${msg}`);
      await this.prisma.attachment.update({
        where: { id: attachmentId },
        data: { scanStatus: 'ERROR' },
      });
    });
  }

  async getOcr(jwtPayload: CognitoJwtPayload, attachmentId: string): Promise<OcrResultEntity> {
    const user = await this.prisma.user.findUnique({ where: { cognitoSub: jwtPayload.sub } });
    if (!user) throw new UnauthorizedException();

    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
      include: {
        email: { select: { mailBox: { select: { userId: true } } } },
        ocrResult: true,
      },
    });

    if (!attachment) throw new NotFoundException('Invoice not found');
    if (attachment.email.mailBox.userId !== user.id) throw new NotFoundException('Invoice not found');

    return {
      scanStatus: attachment.scanStatus,
      fields: (attachment.ocrResult?.fields as { key: string; value: string; confidence: number }[] | undefined) ?? undefined,
    };
  }
}
