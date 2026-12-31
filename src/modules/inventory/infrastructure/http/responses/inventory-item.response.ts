import { ApiProperty } from '@nestjs/swagger';
import { InventoryItem } from '../../../domain/inventory-item.entity';

export class InventoryItemResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'SSD-480' })
  sku: string;

  @ApiProperty({ example: 'Disco SSD 480GB' })
  nameKey: string;

  @ApiProperty({ type: String, nullable: true, example: 'Almacenamiento' })
  category: string | null;

  @ApiProperty({ type: 'integer', example: 5 })
  stock: number;

  @ApiProperty({ example: 50 })
  unitPrice: number;

  @ApiProperty({ type: 'integer', example: 2 })
  minStockAlert: number;

  @ApiProperty()
  isLowStock: boolean;

  @ApiProperty({ description: 'false si se retiró del catálogo.' })
  isActive: boolean;

  @ApiProperty()
  updatedAt: Date;
}

export const toInventoryItemResponse = (
  item: InventoryItem,
): InventoryItemResponse => ({
  id: item.id!,
  sku: item.sku,
  nameKey: item.nameKey,
  category: item.category ?? null,
  stock: item.stock,
  unitPrice: item.unitPrice,
  minStockAlert: item.minStockAlert,
  isLowStock: item.isLowStock(),
  isActive: item.isActive,
  updatedAt: item.updatedAt!,
});
