import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { Trim } from '../../../../../shared/infrastructure/http/validation/decorators';

export class LoginDto {
  @Trim()
  @IsEmail()
  email: string;

  // El largo mínimo se exige al crear la contraseña, no al usarla.
  @IsString()
  @IsNotEmpty()
  password: string;
}
