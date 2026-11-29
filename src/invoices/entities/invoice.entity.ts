import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OcrFieldEntity {
  @ApiProperty()
  key: string;

  @ApiProperty()
  value: string;

  @ApiProperty({ description: 'Confidence score 0-100' })
  confidence: number;
}

export class OcrResultEntity {
  @ApiProperty({ enum: ['PENDING', 'SCANNING', 'DONE', 'ERROR'] })
  scanStatus: string;

  @ApiPropertyOptional({ type: [OcrFieldEntity] })
  fields?: OcrFieldEntity[];
}

export class InvoiceEntity {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'S3 object key' })
  s3Key: string;

  @ApiProperty()
  filename: string;

  @ApiProperty()
  mimeType: string;

  @ApiProperty()
  sizeBytes: number;

  @ApiProperty({ description: 'Email subject' })
  subject: string;

  @ApiProperty({ description: 'Raw from header of the source email' })
  rawFrom: string;

  @ApiProperty({ description: 'Email address of the mailbox the invoice came from' })
  mailBoxEmail: string;

  @ApiProperty({ description: 'ID of the mailbox' })
  mailBoxId: string;

  @ApiProperty()
  sentAt: Date;

  @ApiProperty()
  createdAt: Date;
}

export class InvoiceUrlEntity {
  @ApiProperty({ description: 'Presigned URL valid for 1 hour' })
  url: string;

  @ApiPropertyOptional({ description: 'Expiration timestamp (ISO)' })
  expiresAt: string;
}
