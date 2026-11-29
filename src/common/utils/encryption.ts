import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// AES-256-GCM: cifratura autenticata (garantisce sia riservatezza che integrità).
// Usata per: password IMAP, numeri di telefono, chat ID Telegram nel DB.
// Il IV (nonce) è casuale per ogni encrypt — lo stesso testo produce ciphertext diversi.
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;   // 96 bit — dimensione standard GCM
const TAG_LENGTH = 16;  // 128 bit — authentication tag GCM

function getKey(): Buffer {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be a 64-char hex string');
  }
  // 64 caratteri hex = 32 byte = chiave AES-256
  return Buffer.from(hex, 'hex');
}

// Formato del ciphertext in Base64: [ IV (12B) | AuthTag (16B) | EncryptedData ]
// Il IV e il tag vengono preposti al ciphertext così decrypt sa dove trovarli.
export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decrypt(ciphertext: string): string {
  const buf = Buffer.from(ciphertext, 'base64');
  // Estrae le tre parti dal buffer concatenato
  const iv = buf.subarray(0, IV_LENGTH);
  const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const encrypted = buf.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag); // se il tag non corrisponde, final() lancia un errore
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
