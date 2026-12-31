import { IsInt } from 'class-validator';

export class AdjustStockDto {
  // Que sea mayor a cero lo valida el dominio.
  @IsInt()
  quantity: number;
}
