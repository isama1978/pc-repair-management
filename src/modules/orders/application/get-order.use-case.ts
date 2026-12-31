import { Injectable } from '@nestjs/common';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class GetOrderUseCase {
  constructor(
    private readonly orderRepo: WorkOrderRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute(orderId: string) {
    const order = await this.orderRepo.findById(orderId);
    if (!order) throw new OrderNotFoundException();

    return { order, parts: await this.orderPartsRepo.findByOrderId(orderId) };
  }
}
