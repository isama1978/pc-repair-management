import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';
import { InventoryItem } from '../domain/inventory-item.entity';
import { InventoryRepository } from '../domain/inventory.repository';
import { StockMovementType } from '../domain/stock-movement';

export interface AdjustStockCommand {
  itemId: string;
  type: StockMovementType.ENTRY | StockMovementType.WRITE_OFF;
  quantity: number;
  reason: string;
  userId: string;
}

@Injectable()
export class AdjustStockUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute({
    itemId,
    type,
    quantity,
    reason,
    userId,
  }: AdjustStockCommand): Promise<InventoryItem> {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(itemId);
      if (!item) throw new InventoryItemNotFoundException();

      if (type === StockMovementType.ENTRY) {
        item.addStock(quantity, { type, reason, userId });
      } else {
        item.decreaseStock(quantity, { type, reason, userId });
      }
      await this.inventoryRepo.update(item);
      return item;
    });
  }
}
