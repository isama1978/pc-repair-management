/* Updated OrdersModule */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersController } from './infrastructure/http/orders.controller'; // NEW
import { WorkOrderOrmEntity } from './infrastructure/persistence/work-order.orm-entity';
import { WorkOrderRepository } from './domain/work-order.repository';
import { TypeOrmWorkOrderRepository } from './infrastructure/persistence/typeorm-work-order.repository';
import { CreateOrderUseCase } from './application/create-order.use-case';
import { UpdateOrderStatusUseCase } from './application/update-order-status.use-case';
import { SearchOrdersUseCase } from './application/search-orders.use-case';
import { WorkOrderHistoryOrmEntity } from './infrastructure/persistence/work-order-history.orm-entity';
import { GetOrderHistoryUseCase } from './application/get-order-history.use-case';
import { DeliverOrderUseCase } from './application/deliver-order.use-case';
import { CancelOrderUseCase } from './application/cancel-order.use-case';
import { OrderPartsRepository } from './domain/order-parts.repository';
import { TypeOrmOrderPartsRepository } from './infrastructure/persistence/typeorm-order-parts.repository';
import { InventoryRepository } from '../inventory/domain/inventory.repository';
import { TypeOrmInventoryRepository } from '../inventory/infrastructure/persistance/typeorm-inventory.repository';
import { OrderPartOrmEntity } from './infrastructure/persistence/order-part.orm-entity';
import { InventoryItemOrmEntity } from '../inventory/infrastructure/persistance/inventory-item.orm-entity';
import { RemovePartFromOrderUseCase } from './application/remove-part-from-order.use-case';
import { AddPartToOrderUseCase } from './application/add-part-to-order.use-case';
import { GetOrderUseCase } from './application/get-order.use-case';
import { FindInventoryItemsByOrderIdUseCase } from './application/find-inventory-item-by-order-id.use-case';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkOrderOrmEntity,
      WorkOrderHistoryOrmEntity,
      OrderPartOrmEntity,
      InventoryItemOrmEntity,
    ]),
  ],
  controllers: [OrdersController], // REGISTER CONTROLLER HERE
  providers: [
    GetOrderUseCase,
    CreateOrderUseCase,
    UpdateOrderStatusUseCase,
    SearchOrdersUseCase,
    GetOrderHistoryUseCase,
    CancelOrderUseCase,
    DeliverOrderUseCase,
    AddPartToOrderUseCase,
    RemovePartFromOrderUseCase,
    FindInventoryItemsByOrderIdUseCase,
    {
      provide: WorkOrderRepository,
      useClass: TypeOrmWorkOrderRepository,
    },
    {
      provide: OrderPartsRepository,
      useClass: TypeOrmOrderPartsRepository,
    },
    {
      provide: InventoryRepository,
      useClass: TypeOrmInventoryRepository,
    },
  ],
})
export class OrdersModule {}
