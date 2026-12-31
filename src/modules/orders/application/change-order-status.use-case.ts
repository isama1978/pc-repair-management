import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { Actor } from '../../../shared/domain/actor';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { OrderHistory } from '../domain/work-order-history.entity';
import { WorkOrderStatus } from '../domain/work-order-status';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class ChangeOrderStatusUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
  ) {}

  async execute(
    orderId: string,
    actor: Actor,
    status: WorkOrderStatus,
    notes: string,
  ): Promise<void> {
    await this.unitOfWork.run(async () => {
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException();
      order.ensureCanBeModifiedBy(actor);

      const previousStatus = order.status;
      order.changeStatus(status);

      await this.orderRepo.update(order);
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus,
          notes,
        }),
      );
    });
  }
}
