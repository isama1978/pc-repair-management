import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { Actor } from '../../../shared/domain/actor';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { OrderHistory } from '../domain/work-order-history.entity';
import { OrderDetails } from '../domain/work-order.entity';
import { WorkOrderRepository } from '../domain/work-order.repository';

/** Registra el diagnóstico, los datos del equipo y la mano de obra. */
@Injectable()
export class EditOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute(
    orderId: string,
    actor: Actor,
    details: OrderDetails,
    notes: string,
  ): Promise<void> {
    await this.unitOfWork.run(async () => {
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException();
      order.ensureCanBeModifiedBy(actor);

      order.updateDetails(details);
      order.recalculateTotal(
        await this.orderPartsRepo.sumTotalByOrderId(orderId),
      );

      await this.orderRepo.update(order);
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus: order.status,
          notes,
        }),
      );
    });
  }
}
