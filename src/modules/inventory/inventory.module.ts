import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdjustStockUseCase } from './application/adjust-stock.use-case';
import { CreateInventoryItemUseCase } from './application/create-inventory-item.use-case';
import { QueryInventoryUseCase } from './application/query-inventory.use-case';
import { UpdateInventoryItemUseCase } from './application/update-inventory-item.use-case';
import { InventoryRepository } from './domain/inventory.repository';
import { InventoryController } from './infrastructure/http/inventory.controller';
import { InventoryItemOrmEntity } from './infrastructure/persistance/inventory-item.orm-entity';
import { StockMovementOrmEntity } from './infrastructure/persistance/stock-movement.orm-entity';
import { TypeOrmInventoryRepository } from './infrastructure/persistance/typeorm-inventory.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([InventoryItemOrmEntity, StockMovementOrmEntity]),
  ],
  controllers: [InventoryController],
  providers: [
    QueryInventoryUseCase,
    CreateInventoryItemUseCase,
    UpdateInventoryItemUseCase,
    AdjustStockUseCase,
    { provide: InventoryRepository, useClass: TypeOrmInventoryRepository },
  ],
  // Puerto que usan las órdenes para descontar y devolver repuestos
  exports: [InventoryRepository],
})
export class InventoryModule {}
