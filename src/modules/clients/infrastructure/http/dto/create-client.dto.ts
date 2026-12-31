import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  MaxChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class CreateClientDto {
  @ApiProperty({ example: 'Clara Cliente' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(255)
  fullname: string;

  @ApiProperty({ example: '11 5555-1234' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(20)
  phone: string;

  @ApiProperty({ example: '30111222' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(40)
  dni: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'clara@example.com',
  })
  @Trim()
  @IsEmail()
  @MaxChars(255)
  @IsOptional()
  email?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Av. Siempreviva 742',
  })
  @Trim()
  @IsString()
  @IsOptional()
  address?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Prefiere WhatsApp',
  })
  @Trim()
  @IsString()
  @IsOptional()
  notes?: string | null;
}
