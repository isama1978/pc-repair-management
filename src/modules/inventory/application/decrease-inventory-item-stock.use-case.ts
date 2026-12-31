// src/modules/inventory/application/decrease-inventory-item-stock.use-case.ts
import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';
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
        throw new InventoryItemNotFoundException();
      }

      // La entidad de dominio se encarga de validar si hay stock suficiente
      item.decreaseStock(quantity);

      await this.inventoryRepo.update(item);

      return item;
    });
  }
}
