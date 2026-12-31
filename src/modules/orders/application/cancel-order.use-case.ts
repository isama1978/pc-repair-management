import { Injectable } from '@nestjs/common';
import { WorkOrderRepository } from 'src/modules/orders/domain/work-order.repository';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { OrderPartsRepository } from 'src/modules/orders/domain/order-parts.repository';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { Actor } from '../../common/domain/actor';
import { StockMovementType } from '../../inventory/domain/stock-movement';
import { OrderHistory } from '../domain/work-order-history.entity';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';

@Injectable()
export class CancelOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
    private readonly inventoryRepo: InventoryRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute(orderId: string, actor: Actor, reason: string): Promise<void> {
    await this.unitOfWork.run(async () => {
      // 1. Validar la orden
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      if (!order) throw new OrderNotFoundException();
      order.ensureCanBeModifiedBy(actor);

      const oldStatus = order.status; // 👈 Guardamos el estado previo para el historial

      // 🛡️ La entidad valida el cambio y ajusta el total
      order.cancel(reason);

      // 2 y 3. Devolución de repuestos (Tu lógica actual)
      const assignedParts = await this.orderPartsRepo.findByOrderId(orderId);
      // Orden fijo: dos cancelaciones con los mismos repuestos no se bloquean entre sí.
      assignedParts.sort((a, b) => a.partId.localeCompare(b.partId));
      for (const assigned of assignedParts) {
        const inventoryItem = await this.inventoryRepo.findByIdForUpdate(
          assigned.partId,
        );
        if (inventoryItem) {
          inventoryItem.addStock(assigned.quantity, {
            type: StockMovementType.ORDER_RETURN,
            userId: actor.userId,
            orderId,
            reason: order.cancellationReason,
          });
          await this.inventoryRepo.update(inventoryItem);
        }
        await this.orderPartsRepo.removePart(assigned.id!);
      }

      // 4. Guardar la orden
      await this.orderRepo.update(order);

      // 5. REGISTRO EN EL HISTORIAL (Dentro de la transacción)
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus: oldStatus,
          notes: order.cancellationReason!,
        }),
      );
    });
  }
}
