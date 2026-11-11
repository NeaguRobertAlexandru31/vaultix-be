import { readFileSync, existsSync } from 'fs';
import * as https from 'https';

const POSTMAN_API_KEY = process.env.POSTMAN_API_KEY;
if (!POSTMAN_API_KEY) {
  console.error('Variabile POSTMAN_API_KEY mancante nel .env');
  process.exit(1);
}
const SWAGGER_PATH = './api/swagger.yaml';

function importOpenApi(yaml: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ type: 'string', input: yaml });
    const data = Buffer.from(payload);
    const req = https.request(
      {
        hostname: 'api.getpostman.com',
        path: '/import/openapi',
        method: 'POST',
        headers: {
          'X-Api-Key': POSTMAN_API_KEY,
          'Content-Type': 'application/json',
          'Content-Length': data.length,
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk: Buffer) => (body += chunk.toString()));
        res.on('end', () => {
          console.log('Postman response:', body);
          resolve(res.statusCode ?? 0);
        });
      },
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function main(): Promise<void> {
  if (!existsSync(SWAGGER_PATH)) {
    console.error(`File non trovato: ${SWAGGER_PATH}`);
    console.error('Eseguire prima: npm run swagger:export');
    process.exit(1);
  }

  const yaml = readFileSync(SWAGGER_PATH, 'utf-8');
  console.log('Sincronizzazione Postman collection...');

  try {
    const status = await importOpenApi(yaml);
    if (status >= 200 && status < 300) {
      console.log('Postman collection aggiornata con successo.');
    } else {
      process.exit(1);
    }
  } catch (err) {
    console.error('Errore sync Postman:', err);
    process.exit(1);
  }
}

void main();
