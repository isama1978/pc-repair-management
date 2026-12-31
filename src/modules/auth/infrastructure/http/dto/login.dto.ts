import { IsEmail, IsNotEmpty } from 'class-validator';
import { MinChars } from '../../../../../common/validation/decorators';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @MinChars(6)
  password: string;
}
