import { readFileSync, existsSync } from 'fs';
import * as https from 'https';

const POSTMAN_API_KEY = process.env.POSTMAN_API_KEY;
if (!POSTMAN_API_KEY) {
  console.error('Variabile POSTMAN_API_KEY mancante nel .env');
  process.exit(1);
}

const COLLECTION_UID = '30117185-0e02366e-40f0-4e70-a235-ca1bb2102769';
const SWAGGER_PATH = './api/swagger.yaml';

type PostmanItem = Record<string, unknown>;
type PostmanCollection = { info: PostmanItem; item: PostmanItem[] };

function httpRequest(options: https.RequestOptions, body?: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(body) : undefined;
    if (data) options.headers = { ...options.headers, 'Content-Length': data.length };
    const req = https.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk: Buffer) => (responseBody += chunk.toString()));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: responseBody }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function importOpenApi(yaml: string): Promise<string> {
  const res = await httpRequest(
    {
      hostname: 'api.getpostman.com',
      path: '/import/openapi',
      method: 'POST',
      headers: { 'X-Api-Key': POSTMAN_API_KEY, 'Content-Type': 'application/json' },
    },
    JSON.stringify({ type: 'string', input: yaml }),
  );
  const parsed = JSON.parse(res.body) as { collections?: { uid: string }[] };
  if (!parsed.collections?.length) throw new Error('Import fallito: ' + res.body);
  return parsed.collections[0].uid;
}

async function getCollection(uid: string): Promise<PostmanCollection> {
  const res = await httpRequest({
    hostname: 'api.getpostman.com',
    path: `/collections/${uid}`,
    method: 'GET',
    headers: { 'X-Api-Key': POSTMAN_API_KEY },
  });
  const parsed = JSON.parse(res.body) as { collection: PostmanCollection };
  return parsed.collection;
}

async function putCollection(uid: string, collection: PostmanCollection): Promise<void> {
  const res = await httpRequest(
    {
      hostname: 'api.getpostman.com',
      path: `/collections/${uid}`,
      method: 'PUT',
      headers: { 'X-Api-Key': POSTMAN_API_KEY, 'Content-Type': 'application/json' },
    },
    JSON.stringify({ collection }),
  );
  if (res.status < 200 || res.status >= 300) throw new Error(`PUT fallita: ${res.status} ${res.body}`);
}

async function deleteCollection(uid: string): Promise<void> {
  await httpRequest({
    hostname: 'api.getpostman.com',
    path: `/collections/${uid}`,
    method: 'DELETE',
    headers: { 'X-Api-Key': POSTMAN_API_KEY },
  });
}

function deepStripIds(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(deepStripIds);
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>)
        .filter(([k]) => k !== 'id' && k !== 'uid')
        .map(([k, v]) => [k, deepStripIds(v)]),
    );
  }
  return obj;
}

async function main(): Promise<void> {
  if (!existsSync(SWAGGER_PATH)) {
    console.error(`File non trovato: ${SWAGGER_PATH} — eseguire prima: npm run swagger:export`);
    process.exit(1);
  }

  const yaml = readFileSync(SWAGGER_PATH, 'utf-8');
  console.log('Sincronizzazione Postman collection...');

  let tempUid: string | null = null;
  try {
    tempUid = await importOpenApi(yaml);
    const tempCollection = await getCollection(tempUid);
    const target = await getCollection(COLLECTION_UID);

    const cleanedItems = deepStripIds(tempCollection.item) as PostmanItem[];

    await putCollection(COLLECTION_UID, {
      info: target.info,
      item: cleanedItems,
    });

    console.log('Postman collection aggiornata con successo.');
  } catch (err) {
    console.error('Errore sync Postman:', err);
    process.exit(1);
  } finally {
    if (tempUid) await deleteCollection(tempUid).catch(() => undefined);
  }
}

void main();
