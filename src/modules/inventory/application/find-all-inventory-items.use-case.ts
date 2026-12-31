// src/modules/inventory/application/find-all-inventory-items.use-case.ts
import { Injectable } from '@nestjs/common';
import { InventoryRepository } from '../domain/inventory.repository';

@Injectable()
export class FindAllInventoryItemsUseCase {
  constructor(private readonly inventoryRepo: InventoryRepository) {}

  async execute() {
    return this.inventoryRepo.findAll();
  }
}
