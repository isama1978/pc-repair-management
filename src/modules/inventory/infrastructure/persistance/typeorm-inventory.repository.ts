// src/modules/inventory/infrastructure/persistence/typeorm-inventory.repository.ts

import { Injectable } from '@nestjs/common';
import { InventoryItemOrmEntity } from './inventory-item.orm-entity';
import { TypeOrmUnitOfWork } from '../../../common/infrastructure/typeorm-unit-of-work';
import { InventoryItem } from '../../domain/inventory-item.entity';
import { InventoryRepository } from '../../domain/inventory.repository';
import { isUniqueViolation } from '../../../common/infrastructure/postgres-errors';
import { SkuAlreadyExistsException } from '../../domain/exceptions/sku-already-exists.exception';
import { InvalidDomainValueException } from '../../../common/domain/exceptions/InvalidDomainValueException';

@Injectable()
export class TypeOrmInventoryRepository implements InventoryRepository {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {}

  private get repository() {
    return this.unitOfWork.manager.getRepository(InventoryItemOrmEntity);
  }

  async findBySku(sku: string): Promise<InventoryItem | null> {
    const orm = await this.repository.findOne({ where: { sku } });
    return orm ? this.toDomain(orm) : null;
  }

  async findAll(): Promise<InventoryItem[]> {
    const orms = await this.repository.find({ order: { sku: 'ASC' } });
    return orms.map(this.toDomain.bind(this));
  }

  async findById(id: string): Promise<InventoryItem | null> {
    const orm = await this.repository.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByIdForUpdate(id: string): Promise<InventoryItem | null> {
    const orm = await this.repository.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    return orm ? this.toDomain(orm) : null;
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async update(item: InventoryItem): Promise<void> {
    if (!item.id) {
      throw new InvalidDomainValueException('CANNOT_UPDATE_ITEM_WITHOUT_ID');
    }
    await this.repository
      .update(item.id, {
        sku: item.sku,
        nameKey: item.nameKey,
        category: item.category,
        stock: item.stock,
        unitPrice: item.unitPrice,
        minStockAlert: item.minStockAlert,
        updatedAt: item.updatedAt,
      })
      .catch(this.translateError(item.sku));
  }

  async findByOrderId(id: string): Promise<InventoryItem[]> {
    const orms = await this.repository.find({ where: { id } });
    return orms.map(this.toDomain.bind(this));
  }

  async findLowStock(): Promise<InventoryItem[]> {
    const orms = await this.repository
      .createQueryBuilder('inventory')
      .where('inventory.stock <= inventory.minStockAlert')
      .orderBy('inventory.sku')
      .getMany();

    return orms.map((orm) => this.toDomain(orm));
  }

  async deleteByOrderId(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const orm = this.repository.create({
      sku: item.sku,
      nameKey: item.nameKey,
      category: item.category,
      unitPrice: item.unitPrice,
      stock: item.stock,
      minStockAlert: item.minStockAlert,
    });
    const saved = await this.repository
      .save(orm)
      .catch(this.translateError(item.sku));
    return this.toDomain(saved);
  }

  /** El SKU repetido lo detecta la base: así no hay carrera entre dos altas. */
  private translateError(sku: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) throw new SkuAlreadyExistsException(sku);
      throw error;
    };
  }

  private toDomain(orm: InventoryItemOrmEntity): InventoryItem {
    return new InventoryItem({
      id: orm.id,
      sku: orm.sku,
      nameKey: orm.nameKey,
      category: orm.category,
      stock: orm.stock,
      unitPrice: orm.unitPrice,
      minStockAlert: orm.minStockAlert,
      updatedAt: orm.updatedAt,
    });
  }
}
