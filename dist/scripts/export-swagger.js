"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const swagger_1 = require("@nestjs/swagger");
const app_module_1 = require("../app.module");
const fs_1 = require("fs");
const js_yaml_1 = require("js-yaml");
async function exportSwagger() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { logger: false });
    const config = new swagger_1.DocumentBuilder()
        .setTitle('Vaultix API')
        .setVersion('1.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
        .build();
    const document = swagger_1.SwaggerModule.createDocument(app, config);
    (0, fs_1.writeFileSync)('./api/swagger.yaml', (0, js_yaml_1.dump)(document, { indent: 2 }));
    await app.close();
    console.log('api/swagger.yaml aggiornato.');
}
void exportSwagger();
//# sourceMappingURL=export-swagger.js.map