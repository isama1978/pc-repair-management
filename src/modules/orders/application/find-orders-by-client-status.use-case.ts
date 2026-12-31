import { Injectable } from '@nestjs/common';
import { WorkOrderStatus } from '../domain/work-order-status';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class FindOrdersByStatusUseCase {
  constructor(private readonly repository: WorkOrderRepository) {}

  async execute(status: WorkOrderStatus) {
    return this.repository.findByStatus(status);
  }
}
