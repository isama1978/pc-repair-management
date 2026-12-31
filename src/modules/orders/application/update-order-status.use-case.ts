import { Injectable } from '@nestjs/common';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { OrderHistory } from '../domain/work-order-history.entity';
import { UpdateOrderDto } from '../infrastructure/http/dto/update-order.dto';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { Actor } from '../../common/domain/actor';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';

@Injectable()
export class UpdateOrderStatusUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly repository: WorkOrderRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute(
    orderId: string,
    actor: Actor,
    data: Partial<UpdateOrderDto>,
  ): Promise<void> {
    // La orden y su historial se guardan juntos o no se guardan.
    await this.unitOfWork.run(() => this.update(orderId, actor, data));
  }

  private async update(
    orderId: string,
    actor: Actor,
    data: Partial<UpdateOrderDto>,
  ) {
    const order = await this.repository.findByIdForUpdate(orderId);
    if (!order) throw new OrderNotFoundException();
    order.ensureCanBeModifiedBy(actor);

    const oldStatus = order.status;

    const { status, notes, ...technicalData } = data;

    // 1. Actualizamos datos técnicos/financieros (Mano de obra, diagnóstico, etc.)
    // Esto ahora funciona sin errores de getters.
    order.updateTechnicalData(technicalData);
    order.recalculateTotal(
      await this.orderPartsRepo.sumTotalByOrderId(orderId),
    );

    // 2. Procesamos el cambio de estado con las reglas del dominio
    if (status && status !== oldStatus) {
      order.changeStatus(status);
    }

    // 3. Guardamos todo en una sola operación
    await this.repository.update(order);

    // 4. REGISTRO EN EL HISTORIAL
    await this.repository.saveHistory(
      OrderHistory.fromOrder(orderId, order, {
        userId: actor.userId,
        previousStatus: oldStatus,
        notes: notes || 'Actualización de información',
      }),
    );
  }
}
