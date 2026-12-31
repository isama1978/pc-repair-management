import { Injectable } from '@nestjs/common';
import { PageRequest } from '../../../shared/domain/page';
import { InventoryItemNotFoundException } from '../domain/exceptions/inventory-item-not-found.exception';
import { InventoryItem } from '../domain/inventory-item.entity';
import {
  InventoryFilters,
  InventoryRepository,
  MovementFilters,
} from '../domain/inventory.repository';

@Injectable()
export class QueryInventoryUseCase {
  constructor(private readonly inventoryRepo: InventoryRepository) {}

  async findById(id: string): Promise<InventoryItem> {
    const item = await this.inventoryRepo.findById(id);
    if (!item) throw new InventoryItemNotFoundException();
    return item;
  }

  async search(filters: InventoryFilters, page: PageRequest) {
    return this.inventoryRepo.search(filters, page);
  }

  async searchMovements(filters: MovementFilters, page: PageRequest) {
    return this.inventoryRepo.searchMovements(filters, page);
  }
}
