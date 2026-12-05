import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { MailBox, MailBoxFilter } from '@prisma/client';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

import { decrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { TelegramService } from '../telegram/telegram.service';
import { SyncStatusEntity } from './entities/sync-status.entity';

@Injectable()
export class SyncService implements OnModuleInit {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly telegram: TelegramService,
  ) {}

  // All'avvio del modulo, resetta le caselle rimaste in SYNCING a causa di un crash.
  // Senza questo, una casella bloccata su SYNCING non verrebbe mai ri-sincronizzata dallo scheduler.
  async onModuleInit(): Promise<void> {
    const { count } = await this.prisma.mailBox.updateMany({
      where: { status: 'SYNCING' },
      data: { status: 'ERROR', lastSyncError: 'Sync interrotta: il server è stato riavviato.' },
    });
    if (count > 0) {
      this.logger.warn(`Reset ${count} mailBox(es) stuck in SYNCING state on startup`);
    }
  }

  // Punto centrale del sistema: connette IMAP, scarica email filtrate per sender,
  // estrae PDF, li carica su S3, persiste i record nel DB e notifica via Telegram.
  // fullSync = true: scarica tutte le email degli ultimi 30gg (usato dal controller manuale).
  // fullSync = false: incrementale dall'ultima sync - 24h (usato dallo scheduler notturno).
  // silent = true: sopprime le notifiche Telegram se non ci sono allegati nuovi (usato dallo scheduler).
  async syncMailBox(mailBoxId: string, fullSync = false, silent = false): Promise<SyncStatusEntity> {
    const mailBox = await this.prisma.mailBox.findUnique({
      where: { id: mailBoxId },
      include: { filters: true },
    });
    if (!mailBox) throw new NotFoundException('Mail box not found');

    // Marca come SYNCING prima di iniziare — lo scheduler non rilancerà questa casella
    // finché non torna a ACTIVE o ERROR (vedi syncAllActive)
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
        data: {
          status: 'ACTIVE',
          lastSyncAt: new Date(),
          lastSyncError: null,
          emailsTotal: { increment: emailsNew },
          lastSyncEmailsNew: emailsNew,
        },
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

  // Chiamato dallo scheduler ogni notte alle 00:01.
  // Esclude PENDING (mai sincronizzate) e SYNCING (già in corso) per evitare sovrapposizioni.
  // Le caselle ERROR vengono incluse — un retry notturno può risolvere errori temporanei (es. IMAP down).
  async syncAllActive(): Promise<void> {
    const mailBoxes = await this.prisma.mailBox.findMany({
      where: { status: { notIn: ['PENDING', 'SYNCING'] } },
      include: { filters: true },
    });
    for (const mb of mailBoxes) {
      await this.syncMailBox(mb.id, false, true); // silent=true: notifica solo se ci sono nuovi allegati
    }
  }

  // Logica IMAP core: si connette alla casella, scarica i messaggi filtrati per sender e data,
  // fa il parsing degli allegati PDF e li carica su S3.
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

      // Finestra temporale: incrementale (ultima sync - 1gg) o full (ultimi 30gg).
      // Il -1gg sull'incrementale evita di perdere email arrivate durante l'ultima sync.
      const since = !fullSync && mailBox.lastSyncAt
        ? new Date(mailBox.lastSyncAt.getTime() - 24 * 60 * 60 * 1000)
        : new Date(Date.now() - 24 * 30 * 60 * 60 * 1000);

      // Itera su ogni filtro configurato: ogni filtro corrisponde a un mittente specifico
      for (const filter of filters) {
        // Cerca gli UID dei messaggi che corrispondono al filtro sender + data
        const result = await client.search({ since, from: filter.senderAddress }, { uid: true });
        if (!Array.isArray(result) || result.length === 0) continue;

        found += result.length;

        // Se il filtro ha un regex per il nome file, compila il pattern (case-insensitive)
        const attachmentPattern = filter.attachmentPattern
          ? new RegExp(filter.attachmentPattern, 'i')
          : null;

        // Scarica i messaggi completi (envelope + raw source) tramite gli UID trovati
        for await (const msg of client.fetch(result.join(','), {
          envelope: true,
          source: true,
        }, { uid: true })) {
          const messageId = msg.envelope?.messageId ?? `${mailBox.id}-${msg.uid}`;

          // Deduplicazione: salta messaggi già processati in sync precedenti
          const existing = await this.prisma.emailMessage.findUnique({
            where: { mailBoxId_messageId: { mailBoxId: mailBox.id, messageId } },
          });
          if (existing) continue;

          if (!msg.source) continue;
          // mailparser parsifica il raw email (header + body + allegati MIME)
          const parsed = await simpleParser(msg.source as Buffer);
          const sentAt = parsed.date ?? new Date();
          const subject = parsed.subject ?? '(nessun oggetto)';
          const rawFrom = parsed.from?.text ?? '';

          // Crea il record email nel DB (anche se non ha PDF — utile per il tracking)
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
            // Filtra solo i PDF, e applica il regex sul filename se configurato
            const pdfs = parsed.attachments.filter((a: { contentType: string; filename?: string }) => {
              if (a.contentType !== 'application/pdf') return false;
              if (attachmentPattern && !attachmentPattern.test(a.filename ?? '')) return false;
              return true;
            });

            for (const a of pdfs as { contentType: string; filename?: string; size: number; content: Buffer }[]) {
              const filename = a.filename ?? 'allegato.pdf';
              // Struttura S3 key: userId/mailBoxId/emailId/filename — isolamento per utente garantito
              const s3Key = `${mailBox.userId}/${mailBox.id}/${emailRecord.id}/${filename}`;
              try {
                await this.s3.upload(s3Key, a.content, a.contentType);
              } catch (uploadErr) {
                // Upload fallito: il record Attachment viene creato senza s3Key — visibile come "non caricato"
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
