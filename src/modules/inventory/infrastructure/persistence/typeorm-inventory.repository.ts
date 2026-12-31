import { Injectable } from '@nestjs/common';
import { FindOptionsWhere, Raw } from 'typeorm';
import { InvalidDomainValueException } from '../../../../shared/domain/exceptions/invalid-domain-value.exception';
import { Page, PageRequest } from '../../../../shared/domain/page';
import { contains } from '../../../../shared/infrastructure/persistence/contains';
import { isUniqueViolation } from '../../../../shared/infrastructure/persistence/postgres-errors';
import { TypeOrmUnitOfWork } from '../../../../shared/infrastructure/persistence/typeorm-unit-of-work';
import { SkuAlreadyExistsException } from '../../domain/exceptions/sku-already-exists.exception';
import { InventoryItem } from '../../domain/inventory-item.entity';
import {
  InventoryFilters,
  InventoryRepository,
  MovementFilters,
} from '../../domain/inventory.repository';
import { RecordedStockMovement } from '../../domain/stock-movement';
import { InventoryItemOrmEntity } from './inventory-item.orm-entity';
import { StockMovementOrmEntity } from './stock-movement.orm-entity';

@Injectable()
export class TypeOrmInventoryRepository implements InventoryRepository {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {}

  private get repository() {
    return this.unitOfWork.manager.getRepository(InventoryItemOrmEntity);
  }

  private get movementRepository() {
    return this.unitOfWork.manager.getRepository(StockMovementOrmEntity);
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

  async search(
    { search, lowStock, includeInactive }: InventoryFilters,
    { page, limit }: PageRequest,
  ): Promise<Page<InventoryItem>> {
    const common: FindOptionsWhere<InventoryItemOrmEntity> = {
      ...(!includeInactive && { isActive: true }),
      // Misma regla que InventoryItem.isLowStock()
      ...(lowStock && { stock: Raw((stock) => `${stock} <= min_stock_alert`) }),
    };
    const [orms, total] = await this.repository.findAndCount({
      where: search
        ? [
            { ...common, sku: contains(search) },
            { ...common, nameKey: contains(search) },
          ]
        : common,
      order: { sku: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items: orms.map((orm) => this.toDomain(orm)), total };
  }

  async save(item: InventoryItem): Promise<InventoryItem> {
    const saved = await this.repository
      .save(this.repository.create(this.toColumns(item)))
      .catch(this.translateError(item.sku));
    await this.saveMovements(saved.id, item);
    return this.toDomain(saved);
  }

  async update(item: InventoryItem): Promise<void> {
    if (!item.id) {
      throw new InvalidDomainValueException('CANNOT_UPDATE_ITEM_WITHOUT_ID');
    }
    await this.repository
      .update(item.id, { ...this.toColumns(item), updatedAt: item.updatedAt })
      .catch(this.translateError(item.sku));
    await this.saveMovements(item.id, item);
  }

  async searchMovements(
    { partId, orderId }: MovementFilters,
    { page, limit }: PageRequest,
  ): Promise<Page<RecordedStockMovement>> {
    const [orms, total] = await this.movementRepository.findAndCount({
      where: { partId, orderId },
      relations: ['user'],
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items: orms.map((orm) => this.toMovement(orm)), total };
  }

  private async saveMovements(
    partId: string,
    item: InventoryItem,
  ): Promise<void> {
    if (!item.newMovements.length) return;
    await this.movementRepository.insert(
      item.newMovements.map((movement) => ({ ...movement, partId })),
    );
  }

  /** El SKU repetido lo detecta la base: así no hay carrera entre dos altas. */
  private translateError(sku: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) throw new SkuAlreadyExistsException(sku);
      throw error;
    };
  }

  private toColumns(item: InventoryItem) {
    return {
      sku: item.sku,
      nameKey: item.nameKey,
      category: item.category,
      stock: item.stock,
      unitPrice: item.unitPrice,
      minStockAlert: item.minStockAlert,
      isActive: item.isActive,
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
      isActive: orm.isActive,
      updatedAt: orm.updatedAt,
    });
  }

  private toMovement(orm: StockMovementOrmEntity): RecordedStockMovement {
    return {
      id: orm.id,
      partId: orm.partId,
      type: orm.type,
      quantity: orm.quantity,
      stockAfter: orm.stockAfter,
      reason: orm.reason ?? undefined,
      orderId: orm.orderId ?? undefined,
      user: orm.user
        ? { id: orm.user.id, fullName: orm.user.fullName }
        : undefined,
      createdAt: orm.createdAt,
    };
  }
}
