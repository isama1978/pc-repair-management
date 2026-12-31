import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { Trim } from '../../../../../shared/infrastructure/http/validation/decorators';

export class LoginDto {
  @ApiProperty({ example: 'admin@taller.example' })
  @Trim()
  @IsEmail()
  email: string;

  // El largo mínimo se exige al crear la contraseña, no al usarla.
  @ApiProperty({ example: 'demo1234' })
  @IsString()
  @IsNotEmpty()
  password: string;
}
