import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { InventoryItem } from '../domain/inventory-item.entity';
import { CreateInventoryItemDto } from '../infrastructure/http/dto/create-inventory-item.dto';

@Injectable()
export class CreateInventoryItemUseCase {
  constructor(private readonly inventoryRepo: InventoryRepository) {}

  async execute(dto: CreateInventoryItemDto) {
    const newItem = new InventoryItem({
      sku: dto.sku,
      nameKey: dto.nameKey,
      category: dto.category,
      stock: dto.stock || 0,
      unitPrice: dto.unitPrice,
      minStockAlert: dto.minStockAlert ?? 2,
    });

    return this.inventoryRepo.save(newItem);
  }
}
