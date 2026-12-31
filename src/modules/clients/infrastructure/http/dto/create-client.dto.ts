import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import {
  MaxChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class CreateClientDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(255)
  fullname: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(20)
  phone: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(40)
  dni: string;

  @Trim()
  @IsEmail()
  @MaxChars(255)
  @IsOptional()
  email?: string | null;

  @Trim()
  @IsString()
  @IsOptional()
  address?: string | null;

  @Trim()
  @IsString()
  @IsOptional()
  notes?: string | null;
}
