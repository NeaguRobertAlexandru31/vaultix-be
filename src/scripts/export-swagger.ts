import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from '../app.module';
import { writeFileSync } from 'fs';
import { dump } from 'js-yaml';

async function exportSwagger(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });

  const config = new DocumentBuilder()
    .setTitle('Vaultix API')
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const yaml = dump(document, { indent: 2 });
  writeFileSync('./api/swagger.yaml', yaml);
  writeFileSync('./swagger.yaml', yaml);

  await app.close();
  console.log('api/swagger.yaml e swagger.yaml aggiornati.');
}

void exportSwagger();
