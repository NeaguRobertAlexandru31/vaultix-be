import 'dotenv/config';
import { PrismaClient, Category } from '../node_modules/.prisma/client/index.js';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const suppliers = [
  {
    name: 'Pulsee',
    category: Category.ELECTRICITY,
    senderAddresses: ['bollette@pulsee.it', 'noreply@pulsee.it'],
    subjectPattern: 'fattura|bolletta|riepilogo',
    attachmentPattern: '(?i)(fattura|bolletta).*\\.pdf$',
  },
  {
    name: 'TIM',
    category: Category.INTERNET,
    senderAddresses: ['tim@comunicazioni.tim.it', 'noreply@tim.it'],
    subjectPattern: 'fattura|bolletta|riepilogo conto',
    attachmentPattern: '(?i)(fattura|TIM).*\\.pdf$',
  },
  {
    name: 'Iliad',
    category: Category.INTERNET,
    senderAddresses: ['no-reply@iliad.it', 'fatture@iliad.it'],
    subjectPattern: 'fattura|riepilogo|ricevuta',
    attachmentPattern: '(?i)(fattura|iliad).*\\.pdf$',
  },
  {
    name: 'Movimaol',
    category: Category.HIGHWAY,
    senderAddresses: ['estrattoconto@movimaol.it', 'noreply@movimaol.it'],
    subjectPattern: 'estratto|transiti|rendiconto',
    attachmentPattern: '(?i)(estratto|transiti|movimaol).*\\.pdf$',
  },
];

async function main(): Promise<void> {
  console.log('Seeding suppliers...');

  for (const supplier of suppliers) {
    await prisma.supplier.upsert({
      where: { name: supplier.name },
      update: supplier,
      create: supplier,
    });
    console.log(`  ✓ ${supplier.name}`);
  }

  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
