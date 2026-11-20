import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { MailBox, MailBoxFilter } from '@prisma/client';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

import { decrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { TelegramService } from '../telegram/telegram.service';
import { SyncStatusEntity } from './entities/sync-status.entity';

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly telegram: TelegramService,
  ) {}

  async syncMailBox(mailBoxId: string, fullSync = false, silent = false): Promise<SyncStatusEntity> {
    const mailBox = await this.prisma.mailBox.findUnique({
      where: { id: mailBoxId },
      include: { filters: true },
    });
    if (!mailBox) throw new NotFoundException('Mail box not found');

    await this.prisma.mailBox.update({
      where: { id: mailBoxId },
      data: { status: 'SYNCING' },
    });

    let emailsFound = 0;
    let emailsNew = 0;

    try {
      const result = await this.runSync(mailBox, mailBox.filters, fullSync);
      emailsFound = result.found;
      emailsNew = result.created;

      await this.prisma.mailBox.update({
        where: { id: mailBoxId },
        data: { status: 'ACTIVE', lastSyncAt: new Date(), lastSyncError: null },
      });

      if (!silent) {
        const msg = emailsNew > 0
          ? `📎 ${emailsNew} nuov${emailsNew === 1 ? 'o allegato trovato' : 'i allegati trovati'} su ${mailBox.email}`
          : `✅ Sync completata su ${mailBox.email}: nessun nuovo allegato`;
        await this.telegram.notify(mailBox.userId, msg);
      } else if (emailsNew > 0) {
        await this.telegram.notify(
          mailBox.userId,
          `📎 ${emailsNew} nuov${emailsNew === 1 ? 'o allegato trovato' : 'i allegati trovati'} su ${mailBox.email}`,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Sync failed for mailBox ${mailBoxId}: ${message}`);

      await this.prisma.mailBox.update({
        where: { id: mailBoxId },
        data: { status: 'ERROR', lastSyncError: message },
      });

      await this.telegram.notify(
        mailBox.userId,
        `⚠️ Errore sincronizzazione ${mailBox.email}: ${message}`,
      );
    }

    const updated = await this.prisma.mailBox.findUniqueOrThrow({ where: { id: mailBoxId } });

    return {
      mailBoxId,
      status: updated.status,
      lastSyncAt: updated.lastSyncAt,
      lastSyncError: updated.lastSyncError,
      emailsFound,
      emailsNew,
    };
  }

  async getSyncStatus(mailBoxId: string): Promise<SyncStatusEntity> {
    const mailBox = await this.prisma.mailBox.findUnique({ where: { id: mailBoxId } });
    if (!mailBox) throw new NotFoundException('Mail box not found');

    return {
      mailBoxId,
      status: mailBox.status,
      lastSyncAt: mailBox.lastSyncAt,
      lastSyncError: mailBox.lastSyncError,
      emailsFound: 0,
      emailsNew: 0,
    };
  }

  async syncAllActive(): Promise<void> {
    const mailBoxes = await this.prisma.mailBox.findMany({
      where: { status: { notIn: ['PENDING', 'SYNCING'] } },
      include: { filters: true },
    });
    for (const mb of mailBoxes) {
      await this.syncMailBox(mb.id, false, true);
    }
  }

  private async runSync(
    mailBox: MailBox,
    filters: MailBoxFilter[],
    fullSync: boolean,
  ): Promise<{ found: number; created: number }> {
    const password = decrypt(mailBox.encryptedPassword);

    const client = new ImapFlow({
      host: mailBox.imapHost,
      port: mailBox.imapPort,
      secure: mailBox.imapTls,
      auth: { user: mailBox.email, pass: password },
      logger: false,
    });

    let found = 0;
    let created = 0;

    try {
      await client.connect();
      await client.mailboxOpen('INBOX');

      const since = !fullSync && mailBox.lastSyncAt
        ? new Date(mailBox.lastSyncAt.getTime() - 24 * 60 * 60 * 1000)
        : new Date(Date.now() - 24 * 30 * 60 * 60 * 1000);

      for (const filter of filters) {
        const result = await client.search({ since, from: filter.senderAddress }, { uid: true });
        if (!Array.isArray(result) || result.length === 0) continue;

        found += result.length;

        const attachmentPattern = filter.attachmentPattern
          ? new RegExp(filter.attachmentPattern, 'i')
          : null;

        for await (const msg of client.fetch(result.join(','), {
          envelope: true,
          source: true,
        }, { uid: true })) {
          const messageId = msg.envelope?.messageId ?? `${mailBox.id}-${msg.uid}`;
          const existing = await this.prisma.emailMessage.findUnique({
            where: { mailBoxId_messageId: { mailBoxId: mailBox.id, messageId } },
          });
          if (existing) continue;

          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source as Buffer);
          const sentAt = parsed.date ?? new Date();
          const subject = parsed.subject ?? '(nessun oggetto)';
          const rawFrom = parsed.from?.text ?? '';

          const emailRecord = await this.prisma.emailMessage.create({
            data: {
              mailBoxId: mailBox.id,
              messageId,
              subject,
              sentAt,
              rawFrom,
            },
          });

          if (parsed.attachments?.length) {
            const pdfs = parsed.attachments.filter((a: { contentType: string; filename?: string }) => {
              if (a.contentType !== 'application/pdf') return false;
              if (attachmentPattern && !attachmentPattern.test(a.filename ?? '')) return false;
              return true;
            });

            for (const a of pdfs as { contentType: string; filename?: string; size: number; content: Buffer }[]) {
              const filename = a.filename ?? 'allegato.pdf';
              const s3Key = `${mailBox.userId}/${mailBox.id}/${emailRecord.id}/${filename}`;
              try {
                await this.s3.upload(s3Key, a.content, a.contentType);
              } catch (uploadErr) {
                this.logger.error(`S3 upload failed for ${s3Key}: ${uploadErr}`);
              }
              await this.prisma.attachment.create({
                data: {
                  emailId: emailRecord.id,
                  filename,
                  mimeType: a.contentType,
                  sizeBytes: a.size,
                  s3Key,
                },
              });
            }
          }

          created++;
        }
      }
    } finally {
      await client.logout();
    }

    return { found, created };
  }
}
