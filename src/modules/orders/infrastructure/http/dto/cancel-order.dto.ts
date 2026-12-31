import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import {
  MaxChars,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class CancelOrderDto {
  @ApiProperty({ example: 'El cliente rechazó el presupuesto' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  @MaxChars(500)
  reason: string;
}
