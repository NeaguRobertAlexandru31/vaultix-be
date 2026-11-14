import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { Public } from './common/decorators/public/public.decorator';
import { AppService } from './app.service';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @Public()
  @ApiOperation({ summary: 'Health check' })
  @ApiResponse({ status: 200, description: 'Service is up', schema: { example: { status: 'ok', timestamp: '2026-01-01T00:00:00.000Z', version: '0.0.1' } } })
  getHealth(): { status: string; timestamp: string; version: string } {
    return this.appService.getHealth();
  }
}
