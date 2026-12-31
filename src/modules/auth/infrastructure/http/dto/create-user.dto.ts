import { ApiProperty } from '@nestjs/swagger';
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
  @ApiProperty({ example: 'ana@example.com' })
  @Trim()
  @IsEmail()
  @MaxChars(255)
  email: string;

  @ApiProperty({ example: 'Ana Técnica' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(100)
  fullName: string;

  @ApiProperty({ example: 'TECH' })
  @IsOneOf(UserRole)
  role: UserRole;

  // No se recorta: los espacios forman parte de la contraseña.
  @ApiProperty({ example: 'secreto1' })
  @IsString()
  @MinChars(MIN_PASSWORD_LENGTH)
  password: string;
}
