import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { MaxChars } from '../../../../../common/validation/decorators';

export class UpdateClientDto {
  @IsString()
  @IsOptional()
  @MaxChars(255)
  fullname: string;

  @IsString()
  @IsOptional()
  @MaxChars(20)
  phone: string;

  @IsString()
  @IsOptional()
  @MaxChars(255)
  email: string;

  @IsString()
  @IsOptional()
  address: string;

  @IsString()
  @IsOptional()
  notes: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(40)
  dni: string;
}
