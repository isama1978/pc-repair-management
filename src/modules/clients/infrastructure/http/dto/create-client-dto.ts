import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { MaxChars } from '../../../../../common/validation/decorators';

export class CreateClientDto {
  @IsString()
  @IsNotEmpty()
  @MaxChars(255)
  fullname: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(20)
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(255)
  email: string;

  @IsString()
  @IsNotEmpty()
  address: string;

  @IsString()
  @IsOptional()
  notes: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(40)
  dni: string;
}
