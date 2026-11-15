import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { CreateMailBoxDto } from './dto/create-mail-box.dto';
import { MailBoxEntity } from './entities/mail-box.entity';
import { MailBoxService } from './mail-box.service';

@ApiTags('mail-boxes')
@ApiBearerAuth()
@Controller('mail-boxes')
export class MailBoxController {
  constructor(private readonly mailBoxService: MailBoxService) {}

  @Post()
  @ApiOperation({ summary: 'Add a new IMAP mail box' })
  @ApiResponse({ status: 201, description: 'Mail box created', type: MailBoxEntity })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateMailBoxDto): Promise<MailBoxEntity> {
    return this.mailBoxService.create(req.user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List mail boxes for the current user' })
  @ApiResponse({ status: 200, description: 'List of mail boxes', type: [MailBoxEntity] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Req() req: AuthenticatedRequest): Promise<MailBoxEntity[]> {
    return this.mailBoxService.findAll(req.user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a mail box' })
  @ApiResponse({ status: 204, description: 'Mail box removed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<void> {
    return this.mailBoxService.remove(req.user, id);
  }
}
