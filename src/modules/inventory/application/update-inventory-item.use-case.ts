import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';
import {
  InventoryItem,
  InventoryItemData,
} from '../domain/inventory-item.entity';
import { InventoryRepository } from '../domain/inventory.repository';

@Injectable()
export class UpdateInventoryItemUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(
    id: string,
    data: Partial<InventoryItemData>,
  ): Promise<InventoryItem> {
    return this.change(id, (item) => item.update(data));
  }

  async setActive(id: string, isActive: boolean): Promise<InventoryItem> {
    return this.change(id, (item) =>
      isActive ? item.activate() : item.deactivate(),
    );
  }

  private change(id: string, apply: (item: InventoryItem) => void) {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(id);
      if (!item) throw new InventoryItemNotFoundException();

      apply(item);
      await this.inventoryRepo.update(item);
      return item;
    });
  }
}
