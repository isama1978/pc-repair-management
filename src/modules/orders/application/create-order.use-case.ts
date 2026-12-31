import { Injectable } from '@nestjs/common';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { NewWorkOrderProps, WorkOrder } from '../domain/work-order.entity';

@Injectable()
export class CreateOrderUseCase {
  constructor(private readonly repository: WorkOrderRepository) {}

  async execute(props: NewWorkOrderProps) {
    return await this.repository.save(WorkOrder.create(props));
  }
}
