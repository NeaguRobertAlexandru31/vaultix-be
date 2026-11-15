# vaultix-be

Backend NestJS per Vaultix. Gira su **AWS Lambda** in produzione, con **Neon PostgreSQL** come database e **AWS Cognito** per l'autenticazione.

## Stack

| Layer | Tecnologia |
|---|---|
| Runtime | NestJS 12 (Node.js) |
| Deploy prod | AWS Lambda + API Gateway HTTP API |
| Database | Neon PostgreSQL (serverless, scale-to-zero) |
| ORM | Prisma 7 con `@prisma/adapter-pg` (locale/dev), da migrare a `@neondatabase/serverless` per prod Lambda |
| Auth | AWS Cognito (JWT validato tramite JWKS) |

## Setup locale

```bash
npm install
cp .env.example .env   # compilare le variabili
npm run start:dev      # server su http://localhost:3000
```

## Variabili d'ambiente

Vedi `.env.example` per la lista completa. Quelle obbligatorie:

| Variabile | Descrizione |
|---|---|
| `DATABASE_URL` | Stringa connessione PostgreSQL |
| `AWS_COGNITO_REGION` | Regione AWS del User Pool |
| `AWS_COGNITO_USER_POOL_ID` | ID del Cognito User Pool |
| `AWS_COGNITO_CLIENT_ID` | Client ID dell'app Cognito |
| `POSTMAN_API_KEY` | API key Postman per sync automatico |
| `CORS_ORIGIN` | Origine CORS ammessa (default: `http://localhost:4200`) |
| `OBSERVE_APP_KEY` | App key NestJS Observe (monitoring prod) |
| `OBSERVE_APP_SECRET` | App secret NestJS Observe (monitoring prod) |

## Comandi

```bash
npm run start:dev       # sviluppo locale in watch mode
npm run build           # build produzione
npm run test            # unit test
npm run test:e2e        # integration test
npm run migrate:dev     # prisma migrate dev
npm run migrate:deploy  # prisma migrate deploy (prod)
npm run lint            # eslint
```

## Flusso aggiornamento API → Postman → Frontend

Ogni volta che aggiungi o modifichi un endpoint, eseguire in sequenza:

**1. Sul BE** — aggiorna Swagger e Postman:
```bash
npm run api:update
```
Internamente fa:
1. `swagger:export` — legge i decoratori `@nestjs/swagger` e genera `api/swagger.yaml`
2. `postman:sync` — carica lo yaml su Postman, aggiornando la collection automaticamente

**2. Sul FE** — rigenera il client TypeScript:
```bash
# dalla cartella vaultix-fe
npm run gen:api
```
Copia `api/swagger.yaml` dal BE e rigenera `src/app/core/api/` tramite Orval (servizi Angular + tipi TypeScript).

> Saltare il passo 2 significa avere il FE fuori sincronia con il BE — TypeScript non segnalerà gli endpoint mancanti o modificati.

## Monitoring — NestJS Observe

Il backend invia trace, errori, log e metriche a [NestJS Observe](https://observe.nestjs.com) tramite `ObserveModule` già configurato in `app.module.ts`.

Per collegare un'istanza: `npx @nestjs/observe link` (scrive `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` nel `.env`).

Per analizzare errori o regressioni in produzione, usare il MCP server Observe:
```bash
claude mcp add observe --transport http https://observe-api.nestjs.com/mcp
```

---

## Auth

Il BE **non gestisce login, registrazione o reset password** — tutto delegato ad AWS Cognito.
Il frontend usa Amplify SDK per parlare direttamente con Cognito.

Il BE espone solo:
- `GET /auth/me` — valida il token Cognito e restituisce il profilo utente dal DB
- `POST /auth/sync` — chiamata dal FE dopo il primo login; crea il record `User` sul DB se non esiste

Ogni endpoint protetto richiede l'header:
```
Authorization: Bearer <cognito_access_token>
```

## Struttura

```
src/
├── auth/               # CognitoJwtGuard, /auth/me, /auth/sync
├── common/
│   ├── decorators/     # @Public()
│   ├── filters/        # HttpExceptionFilter globale
│   ├── guards/         # CognitoJwtGuard
│   ├── interceptors/
│   └── pipes/
├── config/             # env validation (Joi)
├── prisma/             # PrismaService singleton
├── scripts/
│   ├── export-swagger.ts
│   └── sync-postman.ts
└── <feature>/          # un modulo per ogni dominio applicativo
    ├── dto/
    ├── entities/
    ├── <feature>.controller.ts
    ├── <feature>.module.ts
    └── <feature>.service.ts
api/
└── swagger.yaml        # generato automaticamente — non modificare a mano
prisma/
├── schema.prisma
└── migrations/
```
