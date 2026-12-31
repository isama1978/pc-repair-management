import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString } from 'class-validator';
import {
  MaxChars,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class AdjustStockDto {
  // Que sea mayor a cero lo valida el dominio.
  @ApiProperty({ type: 'integer', minimum: 1, example: 5 })
  @IsInt()
  quantity: number;

  @ApiProperty({ example: 'Compra a proveedor' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  @MaxChars(500)
  reason: string;
}
