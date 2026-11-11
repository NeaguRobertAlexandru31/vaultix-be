"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const https = __importStar(require("https"));
const POSTMAN_API_KEY = process.env.POSTMAN_API_KEY;
if (!POSTMAN_API_KEY) {
    console.error('Variabile POSTMAN_API_KEY mancante nel .env');
    process.exit(1);
}
const SWAGGER_PATH = './api/swagger.yaml';
function importOpenApi(yaml) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({ type: 'string', input: yaml });
        const data = Buffer.from(payload);
        const req = https.request({
            hostname: 'api.getpostman.com',
            path: '/import/openapi',
            method: 'POST',
            headers: {
                'X-Api-Key': POSTMAN_API_KEY,
                'Content-Type': 'application/json',
                'Content-Length': data.length,
            },
        }, (res) => {
            let body = '';
            res.on('data', (chunk) => (body += chunk.toString()));
            res.on('end', () => {
                console.log('Postman response:', body);
                resolve(res.statusCode ?? 0);
            });
        });
        req.on('error', reject);
        req.write(data);
        req.end();
    });
}
async function main() {
    if (!(0, fs_1.existsSync)(SWAGGER_PATH)) {
        console.error(`File non trovato: ${SWAGGER_PATH}`);
        console.error('Eseguire prima: npm run swagger:export');
        process.exit(1);
    }
    const yaml = (0, fs_1.readFileSync)(SWAGGER_PATH, 'utf-8');
    console.log('Sincronizzazione Postman collection...');
    try {
        const status = await importOpenApi(yaml);
        if (status >= 200 && status < 300) {
            console.log('Postman collection aggiornata con successo.');
        }
        else {
            process.exit(1);
        }
    }
    catch (err) {
        console.error('Errore sync Postman:', err);
        process.exit(1);
    }
}
void main();
//# sourceMappingURL=sync-postman.js.map