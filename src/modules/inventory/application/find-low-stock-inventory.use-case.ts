import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';

@Injectable()
export class FindLowStockInventoryItemsUseCase {
  constructor(private readonly inventoryRepository: InventoryRepository) {}

  async execute() {
    return this.inventoryRepository.findLowStock();
  }
}
