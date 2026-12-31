// src/modules/inventory/application/decrease-inventory-item-stock.use-case.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { UnitOfWork } from '../../common/application/unit-of-work';

@Injectable()
export class DecreaseInventoryItemStockUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(id: string, quantity: number) {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(id);

      if (!item) {
        throw new NotFoundException(`Item with ID ${id} not found`);
      }

      // La entidad de dominio se encarga de validar si hay stock suficiente
      item.decreaseStock(quantity);

      await this.inventoryRepo.update(item);

      return {
        id: item.id,
        sku: item.sku,
        newStock: item.stock,
        message: 'Stock adjusted successfully',
      };
    });
  }
}
