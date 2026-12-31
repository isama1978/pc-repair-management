import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { Actor } from '../../../shared/domain/actor';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { StockMovementType } from '../../inventory/domain/stock-movement';
import { OrderHistory } from '../domain/work-order-history.entity';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { OrderPartNotFoundException } from '../domain/exceptions/order-part-not-found.exception';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class RemovePartFromOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
    private readonly inventoryRepo: InventoryRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute({
    orderId,
    orderPartId,
    actor,
  }: {
    orderId: string;
    orderPartId: string;
    actor: Actor;
  }): Promise<void> {
    await this.unitOfWork.run(async () => {
      // Primero la orden y después el repuesto, igual que al agregar. Con la
      // orden bloqueada, nadie más puede quitar el mismo repuesto a la vez.
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException();
      order.ensureCanBeModifiedBy(actor);
      order.ensureCanChangeParts();

      const orderPart = await this.orderPartsRepo.findById(orderPartId);
      if (!orderPart || orderPart.orderId !== orderId) {
        throw new OrderPartNotFoundException();
      }

      const item = await this.inventoryRepo.findByIdForUpdate(orderPart.partId);
      if (item) {
        item.addStock(orderPart.quantity, {
          type: StockMovementType.ORDER_RETURN,
          userId: actor.userId,
          orderId,
        });
        await this.inventoryRepo.update(item);
      }
      await this.orderPartsRepo.removePart(orderPartId);

      order.recalculateTotal(
        await this.orderPartsRepo.sumTotalByOrderId(orderId),
      );
      await this.orderRepo.update(order);
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus: order.status,
          notes: `Repuesto quitado: ${item?.nameKey ?? orderPart.partId} × ${orderPart.quantity}`,
        }),
      );
    });
  }
}
