import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class CreateMailBoxFilterDto {
  @ApiProperty({ example: 'Pulsee' })
  @IsString()
  @MinLength(1)
  label: string;

  @ApiProperty({ example: 'bollette@pulsee.it' })
  @IsString()
  @MinLength(1)
  senderAddress: string;

  @ApiPropertyOptional({ example: '(fattura|bolletta).*\\.pdf$', nullable: true })
  @IsOptional()
  @IsString()
  attachmentPattern?: string;
}
