import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { Actor } from '../../common/domain/actor';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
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
  }) {
    return this.unitOfWork.run(async () => {
      // Primero la orden y después el repuesto, igual que al agregar. Con la
      // orden bloqueada, nadie más puede quitar el mismo repuesto a la vez.
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException(orderId);
      order.ensureCanBeModifiedBy(actor);
      order.ensureCanChangeParts();

      const orderPart = await this.orderPartsRepo.findById(orderPartId);
      if (!orderPart || orderPart.orderId !== orderId) {
        throw new OrderPartNotFoundException();
      }

      const item = await this.inventoryRepo.findByIdForUpdate(orderPart.partId);
      if (item) {
        item.addStock(orderPart.quantity);
        await this.inventoryRepo.update(item);
      }
      await this.orderPartsRepo.removePart(orderPartId);

      order.recalculateTotal(
        await this.orderPartsRepo.sumTotalByOrderId(orderId),
      );
      await this.orderRepo.update(order);

      return {
        message: 'Part removed and stock restored',
        newTotal: order.totalAmount,
        currentStock: item?.stock,
      };
    });
  }
}
