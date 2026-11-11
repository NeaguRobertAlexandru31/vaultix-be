# vaultix-be

Backend NestJS per Vaultix. Gira su **AWS Lambda** in produzione, con **Neon PostgreSQL** come database e **AWS Cognito** per l'autenticazione.

## Stack

| Layer | Tecnologia |
|---|---|
| Runtime | NestJS 12 (Node.js) |
| Deploy prod | AWS Lambda + API Gateway HTTP API |
| Database | Neon PostgreSQL (serverless, scale-to-zero) |
| ORM | Prisma 7 con `@neondatabase/serverless` |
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

## Flusso aggiornamento API → Postman

Ogni volta che aggiungi o modifichi un endpoint, aggiorna Postman con un solo comando:

```bash
npm run api:update
```

Internamente fa:
1. `swagger:export` — legge i decoratori `@nestjs/swagger` sul codice e genera `api/swagger.yaml`
2. `postman:sync` — carica lo yaml sull'API Postman, aggiornando la collection automaticamente

Non è necessario aprire mai `api/swagger.yaml` direttamente — è solo un file intermedio.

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
