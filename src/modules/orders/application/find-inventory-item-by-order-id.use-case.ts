import { Injectable } from '@nestjs/common';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { OrderPartsRepository } from 'src/modules/orders/domain/order-parts.repository';

@Injectable()
export class FindInventoryItemsByOrderIdUseCase {
  constructor(
    private readonly orderRepo: WorkOrderRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute(orderId: string) {
    if (!(await this.orderRepo.findById(orderId))) {
      throw new OrderNotFoundException();
    }
    // Este método devuelve las instancias de OrderPart (con precio snapshot y nombre)
    return await this.orderPartsRepo.findByOrderId(orderId);
  }
}
