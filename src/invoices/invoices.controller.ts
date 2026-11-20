import { Controller, Get, Param, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedRequest } from '../common/guards/cognito-jwt/cognito-jwt.guard';
import { InvoiceEntity, InvoiceUrlEntity } from './entities/invoice.entity';
import { InvoicesService } from './invoices.service';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List all invoices (PDF attachments) for the authenticated user' })
  @ApiResponse({ status: 200, description: 'List of invoices', type: [InvoiceEntity] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(@Req() req: AuthenticatedRequest): Promise<InvoiceEntity[]> {
    return this.invoicesService.findAll(req.user);
  }

  @Get(':id/url')
  @ApiOperation({ summary: 'Get a presigned URL to access a specific invoice PDF' })
  @ApiResponse({ status: 200, description: 'Presigned URL', type: InvoiceUrlEntity })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async getUrl(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<InvoiceUrlEntity> {
    return this.invoicesService.getUrl(req.user, id);
  }
}
