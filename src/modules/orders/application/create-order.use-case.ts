import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { NewWorkOrderProps, WorkOrder } from '../domain/work-order.entity';
import { OrderHistory } from '../domain/work-order-history.entity';
import { WorkOrderRepository } from '../domain/work-order.repository';

@Injectable()
export class CreateOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly repository: WorkOrderRepository,
  ) {}

  /** Devuelve el id de la orden creada. */
  async execute(
    props: NewWorkOrderProps & { technicianId: string },
    notes?: string,
  ): Promise<string> {
    return this.unitOfWork.run(async () => {
      const order = WorkOrder.create(props);
      const id = await this.repository.save(order);

      await this.repository.saveHistory(
        OrderHistory.fromOrder(id, order, {
          userId: props.technicianId,
          notes: notes || 'Orden registrada',
        }),
      );
      return id;
    });
  }
}
