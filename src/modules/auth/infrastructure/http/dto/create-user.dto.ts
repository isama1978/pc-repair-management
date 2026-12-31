import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import {
  IsOneOf,
  MaxChars,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { MIN_PASSWORD_LENGTH } from '../../../domain/password';
import { UserRole } from '../../../../../shared/domain/user-role';

export class CreateUserDto {
  @Trim()
  @IsEmail()
  @MaxChars(255)
  email: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(100)
  fullName: string;

  @IsOneOf(UserRole)
  role: UserRole;

  // No se recorta: los espacios forman parte de la contraseña.
  @IsString()
  @MinChars(MIN_PASSWORD_LENGTH)
  password: string;
}
