import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';

@Injectable()
export class IncreaseInventoryItemStockUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(id: string, quantity: number) {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(id);
      if (!item) throw new InventoryItemNotFoundException();

      item.addStock(quantity);
      await this.inventoryRepo.update(item);
      return item;
    });
  }
}
