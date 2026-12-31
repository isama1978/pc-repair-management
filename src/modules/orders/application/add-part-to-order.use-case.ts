import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { WorkOrderRepository } from 'src/modules/orders/domain/work-order.repository';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { OrderPartsRepository } from 'src/modules/orders/domain/order-parts.repository';
import { OrderPart } from 'src/modules/orders/domain/order-part.entity';
import { Actor } from '../../common/domain/actor';
import { StockMovementType } from '../../inventory/domain/stock-movement';
import { OrderHistory } from '../domain/work-order-history.entity';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { InventoryItemNotFoundException } from '../../inventory/domain/exceptions/inventory-item-not-found.exception';

@Injectable()
export class AddPartToOrderUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly orderRepo: WorkOrderRepository,
    private readonly inventoryRepo: InventoryRepository,
    private readonly orderPartsRepo: OrderPartsRepository,
  ) {}

  async execute({
    orderId,
    partId,
    quantity,
    actor,
  }: {
    orderId: string;
    partId: string;
    quantity: number;
    actor: Actor;
  }): Promise<void> {
    // Usamos la transacción para asegurar atomicidad
    await this.unitOfWork.run(async () => {
      // 1. Buscar la orden y el repuesto
      // Se bloquean ambas filas: otro pedido sobre la misma orden o el mismo
      // repuesto espera, y nunca calcula con un stock o un total viejos.
      // Siempre en este orden, para que dos pedidos no se bloqueen entre sí.
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      const part = await this.inventoryRepo.findByIdForUpdate(partId);

      if (!order) {
        throw new OrderNotFoundException();
      }
      order.ensureCanBeModifiedBy(actor);
      order.ensureCanChangeParts();
      if (!part) {
        throw new InventoryItemNotFoundException();
      }

      // 2. Lógica de dominio: valida la cantidad y descuenta el stock
      part.decreaseStock(quantity, {
        type: StockMovementType.ORDER_USE,
        userId: actor.userId,
        orderId,
      });

      // 3. Persistencia: Registrar la parte en la orden
      const snapshotPrice = part.unitPrice;
      const orderPart = new OrderPart({
        orderId,
        partId,
        quantity,
        priceAtSnapshot: snapshotPrice,
        partName: part.nameKey,
      });

      // Guardamos la relación
      await this.orderPartsRepo.addPart(orderPart);

      // 4. Persistencia: Actualizar el stock del inventario
      await this.inventoryRepo.update(part);
      // 5. Recalcular el total real de la orden
      // Usamos el método que suma todo lo que ya existe en la DB para esa orden
      const partsTotal = await this.orderPartsRepo.sumTotalByOrderId(orderId);
      order.recalculateTotal(partsTotal);

      // 6. Persistencia: Actualizar la orden con el nuevo monto
      await this.orderRepo.update(order);
      await this.orderRepo.saveHistory(
        OrderHistory.fromOrder(orderId, order, {
          userId: actor.userId,
          previousStatus: order.status,
          notes: `Repuesto agregado: ${part.nameKey} × ${quantity}`,
        }),
      );
    });
  }
}
