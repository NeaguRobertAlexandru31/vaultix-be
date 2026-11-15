import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateMailBoxDto {
  @ApiProperty({ example: 'rob@esempio.it' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'imap.gmail.com' })
  @IsString()
  imapHost: string;

  @ApiPropertyOptional({ example: 993, default: 993 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  imapPort?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  imapTls?: boolean;

  @ApiProperty({ example: 'app-password-16-chars' })
  @IsString()
  password: string;
}
