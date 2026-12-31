import { IsInt, IsNotEmpty, IsString } from 'class-validator';
import {
  MaxChars,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class AdjustStockDto {
  // Que sea mayor a cero lo valida el dominio.
  @IsInt()
  quantity: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  @MaxChars(500)
  reason: string; // Por ejemplo: compra a un proveedor, rotura, recuento
}
