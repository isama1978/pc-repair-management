import { Injectable } from '@nestjs/common';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { NewWorkOrderProps, WorkOrder } from '../domain/work-order.entity';

@Injectable()
export class CreateOrderUseCase {
  constructor(private readonly repository: WorkOrderRepository) {}

  /** Devuelve el id de la orden creada. */
  async execute(props: NewWorkOrderProps): Promise<string> {
    return this.repository.save(WorkOrder.create(props));
  }
}
