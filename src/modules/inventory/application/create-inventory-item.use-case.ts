import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import {
  InventoryItem,
  NewInventoryItem,
} from '../domain/inventory-item.entity';
import { InventoryRepository } from '../domain/inventory.repository';

@Injectable()
export class CreateInventoryItemUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(
    data: NewInventoryItem,
    userId: string,
  ): Promise<InventoryItem> {
    return this.unitOfWork.run(() =>
      this.inventoryRepo.save(InventoryItem.create(data, userId)),
    );
  }
}
