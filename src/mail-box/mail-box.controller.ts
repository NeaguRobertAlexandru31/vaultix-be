import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { CreateMailBoxDto } from './dto/create-mail-box.dto';
import { CreateMailBoxFilterDto } from './dto/create-mail-box-filter.dto';
import { MailBoxFilterEntity } from './entities/mail-box-filter.entity';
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

  @Post(':id/filters')
  @ApiOperation({ summary: 'Add a sender filter to a mail box' })
  @ApiResponse({ status: 201, description: 'Filter created', type: MailBoxFilterEntity })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Mail box not found' })
  async addFilter(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CreateMailBoxFilterDto,
  ): Promise<MailBoxFilterEntity> {
    return this.mailBoxService.addFilter(req.user, id, dto);
  }

  @Delete(':id/filters/:filterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a sender filter from a mail box' })
  @ApiResponse({ status: 204, description: 'Filter removed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Filter not found' })
  async removeFilter(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('filterId') filterId: string,
  ): Promise<void> {
    return this.mailBoxService.removeFilter(req.user, id, filterId);
  }
}
