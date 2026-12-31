import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';
import { InventoryProps } from '../domain/inventory-item.entity';

@Injectable()
export class UpdateInventoryItemUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly inventoryRepo: InventoryRepository,
  ) {}

  async execute(id: string, dto: Partial<InventoryProps>) {
    return this.unitOfWork.run(async () => {
      const item = await this.inventoryRepo.findByIdForUpdate(id);
      if (!item) throw new InventoryItemNotFoundException();

      item.update(dto);

      await this.inventoryRepo.update(item);
      return item;
    });
  }
}
