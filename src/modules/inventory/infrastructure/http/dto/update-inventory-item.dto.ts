import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsNumber,
  MaxLength,
} from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { CreateInventoryItemDto } from './create-inventory-item.dto';

export class UpdateInventoryItemDto extends PartialType(
  CreateInventoryItemDto,
) {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  nameKey: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  sku: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  category: string;

  @IsInt()
  stock: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  unitPrice: number;

  @IsInt()
  minStockAlert: number;
}
