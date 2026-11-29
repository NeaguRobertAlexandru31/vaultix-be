import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'crypto';

import { decrypt, encrypt } from '../common/utils/encryption';
import { PrismaService } from '../prisma/prisma.service';

const LINK_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minuti
const TELEGRAM_API = 'https://api.telegram.org/bot';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Genera un token monouso per collegare Telegram.
  // Il FE mostra il deepLink come QR code — l'utente lo scansiona con Telegram.
  // Prima di generare, cancella i token precedenti non ancora usati (un token attivo per volta).
  async generateLinkToken(userId: string): Promise<{ token: string; deepLink: string }> {
    await this.prisma.telegramLinkToken.deleteMany({
      where: { userId, used: false },
    });

    const token = randomBytes(16).toString('hex'); // 32 caratteri hex, crittograficamente sicuro
    const expiresAt = new Date(Date.now() + LINK_TOKEN_TTL_MS);

    await this.prisma.telegramLinkToken.create({
      data: { userId, token, expiresAt },
    });

    const botUsername = process.env.TELEGRAM_BOT_USERNAME ?? 'VaultixBot';
    // Telegram deep link: apre il bot e invia automaticamente "/start <token>"
    const deepLink = `https://t.me/${botUsername}?start=${token}`;

    return { token, deepLink };
  }

  // Webhook chiamato da Telegram quando l'utente invia un messaggio al bot.
  // Il secret nell'header X-Telegram-Bot-Api-Secret-Token previene richieste non autorizzate.
  async handleWebhook(body: TelegramUpdate, secret: string): Promise<void> {
    if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
      throw new UnauthorizedException('Invalid webhook secret');
    }

    const message = body.message;
    if (!message?.text || !message.chat?.id) return;

    const text = message.text.trim();

    // Telegram invia "/start <token>" quando l'utente clicca sul deepLink del QR
    if (text.startsWith('/start ')) {
      const token = text.slice(7).trim();
      await this.linkUser(token, String(message.chat.id));
    }
  }

  // Invia una notifica all'utente se ha Telegram collegato e le notifiche abilitate.
  // Usato da sync, mail-box e scheduler per comunicare eventi importanti.
  async notify(userId: string, message: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.telegramLinked || !user.encryptedTelegramChatId || !user.notificationsEnabled) return;

    const chatId = decrypt(user.encryptedTelegramChatId);
    await this.sendMessage(chatId, message);
  }

  private async linkUser(token: string, chatId: string): Promise<void> {
    const record = await this.prisma.telegramLinkToken.findUnique({ where: { token } });

    if (!record || record.used || record.expiresAt < new Date()) {
      await this.sendMessage(chatId, '❌ Il codice è scaduto o non valido. Genera un nuovo QR da Vaultix.');
      return;
    }

    // Transazione atomica: aggiorna l'utente E marca il token come usato in un colpo solo.
    // Evita la race condition in cui due richieste simultanee collegassero due chat diverse.
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          encryptedTelegramChatId: encrypt(chatId),
          telegramLinked: true,
        },
      }),
      this.prisma.telegramLinkToken.update({
        where: { id: record.id },
        data: { used: true },
      }),
    ]);

    await this.sendMessage(chatId, '✅ Vaultix collegato! Riceverai notifiche su questo chat.');
    this.logger.log(`Telegram linked for user ${record.userId}`);
  }

  private async sendMessage(chatId: string, text: string): Promise<void> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return;

    try {
      await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      });
    } catch (err) {
      this.logger.error('Failed to send Telegram message', err);
    }
  }
}

export interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id: number };
    from?: { id: number; username?: string };
  };
}
