import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersController } from './infrastructure/http/orders.controller';
import { WorkOrderOrmEntity } from './infrastructure/persistence/work-order.orm-entity';
import { WorkOrderRepository } from './domain/work-order.repository';
import { TypeOrmWorkOrderRepository } from './infrastructure/persistence/typeorm-work-order.repository';
import { CreateOrderUseCase } from './application/create-order.use-case';
import { ChangeOrderStatusUseCase } from './application/change-order-status.use-case';
import { EditOrderUseCase } from './application/edit-order.use-case';
import { SearchOrdersUseCase } from './application/search-orders.use-case';
import { WorkOrderHistoryOrmEntity } from './infrastructure/persistence/work-order-history.orm-entity';
import { GetOrderHistoryUseCase } from './application/get-order-history.use-case';
import { DeliverOrderUseCase } from './application/deliver-order.use-case';
import { CancelOrderUseCase } from './application/cancel-order.use-case';
import { OrderPartsRepository } from './domain/order-parts.repository';
import { TypeOrmOrderPartsRepository } from './infrastructure/persistence/typeorm-order-parts.repository';
import { InventoryModule } from '../inventory/inventory.module';
import { OrderPartOrmEntity } from './infrastructure/persistence/order-part.orm-entity';
import { RemovePartFromOrderUseCase } from './application/remove-part-from-order.use-case';
import { AddPartToOrderUseCase } from './application/add-part-to-order.use-case';
import { GetOrderUseCase } from './application/get-order.use-case';
import { GetOrderPartsUseCase } from './application/get-order-parts.use-case';

@Module({
  imports: [
    InventoryModule,
    TypeOrmModule.forFeature([
      WorkOrderOrmEntity,
      WorkOrderHistoryOrmEntity,
      OrderPartOrmEntity,
    ]),
  ],
  controllers: [OrdersController],
  providers: [
    GetOrderUseCase,
    CreateOrderUseCase,
    EditOrderUseCase,
    ChangeOrderStatusUseCase,
    SearchOrdersUseCase,
    GetOrderHistoryUseCase,
    CancelOrderUseCase,
    DeliverOrderUseCase,
    AddPartToOrderUseCase,
    RemovePartFromOrderUseCase,
    GetOrderPartsUseCase,
    {
      provide: WorkOrderRepository,
      useClass: TypeOrmWorkOrderRepository,
    },
    {
      provide: OrderPartsRepository,
      useClass: TypeOrmOrderPartsRepository,
    },
  ],
})
export class OrdersModule {}
