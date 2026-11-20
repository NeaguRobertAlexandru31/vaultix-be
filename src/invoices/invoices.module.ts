import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { S3Module } from '../s3/s3.module';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [PrismaModule, S3Module],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
