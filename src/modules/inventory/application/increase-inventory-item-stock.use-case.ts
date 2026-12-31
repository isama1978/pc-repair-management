import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { EntityNotFoundException } from 'src/modules/common/domain/exceptions/EntityNotFoundException';

@Injectable()
export class IncreaseInventoryItemStockUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(id: string, quantity: number) {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(id);
      if (!item) throw new EntityNotFoundException('InventoryItem', id);

      item.addStock(quantity);
      await this.inventoryRepo.update(item);
      return item;
    });
  }
}
