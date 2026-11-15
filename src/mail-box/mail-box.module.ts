import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { MailBoxController } from './mail-box.controller';
import { MailBoxService } from './mail-box.service';

@Module({
  imports: [PrismaModule],
  controllers: [MailBoxController],
  providers: [MailBoxService],
})
export class MailBoxModule {}
