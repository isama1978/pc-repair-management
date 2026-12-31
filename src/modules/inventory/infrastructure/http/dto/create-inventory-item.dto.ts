import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsNumber,
} from 'class-validator';
import { MaxChars } from '../../../../../shared/infrastructure/http/validation/decorators';

export class CreateInventoryItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxChars(100)
  nameKey: string; // Clave única para internacionalización

  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  sku: string; // SKU único para identificar el inventario

  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  category: string; // Categoría del inventario (ej. 'hardware', 'software')

  @IsInt()
  stock: number; // Stock actual

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  unitPrice: number; // Precio unitario

  @IsInt()
  @IsOptional()
  minStockAlert?: number; // Stock mínimo para alertar (por defecto 2)
}
