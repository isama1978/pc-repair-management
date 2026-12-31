import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { Actor } from '../../common/domain/actor';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { OrderHistory } from '../domain/work-order-history.entity';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class DeliverOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
  ) {}

  async execute(orderId: string, actor: Actor, notes?: string) {
    return this.unitOfWork.run(async () => {
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException(orderId);
      order.ensureCanBeModifiedBy(actor);

      const previousStatus = order.status;
      order.deliver();

      await this.orderRepo.update(order);
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus,
          notes: notes || 'Equipo entregado al cliente',
        }),
      );

      return { message: 'Order delivered', status: order.status };
    });
  }
}
