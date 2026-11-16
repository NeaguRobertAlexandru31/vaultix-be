import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { Public } from '../common/decorators/public/public.decorator';
import type { TelegramUpdate } from './telegram.service';
import { TelegramService } from './telegram.service';

@ApiExcludeController()
@Controller('telegram')
export class TelegramController {
  constructor(private readonly telegramService: TelegramService) {}

  @Post('webhook')
  @Public()
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Body() body: TelegramUpdate,
    @Headers('x-telegram-bot-api-secret-token') secret: string,
  ): Promise<void> {
    await this.telegramService.handleWebhook(body, secret);
  }
}
