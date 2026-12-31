import { Injectable } from '@nestjs/common';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { OrderHistory } from '../domain/work-order-history.entity';
import { UpdateOrderDto } from '../infrastructure/http/dto/update-order.dto';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';

@Injectable()
export class UpdateOrderStatusUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly repository: WorkOrderRepository,
  ) {}

  async execute(
    orderId: string,
    technicianId: string,
    data: Partial<UpdateOrderDto>,
  ) {
    // La orden y su historial se guardan juntos o no se guardan.
    return this.unitOfWork.run(() => this.update(orderId, technicianId, data));
  }

  private async update(
    orderId: string,
    technicianId: string,
    data: Partial<UpdateOrderDto>,
  ) {
    const order = await this.repository.findByIdForUpdate(orderId);
    if (!order) throw new OrderNotFoundException(orderId);

    const oldStatus = order.status;

    const { status, notes, ...technicalData } = data;

    // 1. Actualizamos datos técnicos/financieros (Mano de obra, diagnóstico, etc.)
    // Esto ahora funciona sin errores de getters.
    order.updateTechnicalData(technicalData);

    // 2. Procesamos el cambio de estado con las reglas del dominio
    if (status && status !== oldStatus) {
      order.changeStatus(status);
    }

    // 3. Guardamos todo en una sola operación
    await this.repository.update(order);

    const newOrder = new OrderHistory({
      orderId,
      userId: technicianId,
      previousStatus: oldStatus,
      newStatus: status || oldStatus,
      notes: notes || 'Actualización de información',
      serialNumber: order.serialNumber,
      aestheticCondition: order.aestheticCondition,
      reportedFailure: order.reportedFailure,
      laborCost: order.laborCost,
      totalAmount: order.totalAmount,
      technicalDiagnosis: order.technicalDiagnosis,
    });

    // 4. REGISTRO EN EL HISTORIAL
    await this.repository.saveHistory(newOrder);

    return order;
  }
}
