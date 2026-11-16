import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { TelegramModule } from '../telegram/telegram.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [PrismaModule, TelegramModule],
  providers: [AuthService],
  controllers: [AuthController],
})
export class AuthModule {}
