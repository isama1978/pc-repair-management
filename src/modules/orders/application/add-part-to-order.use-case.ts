import { Injectable } from '@nestjs/common';
import { UnitOfWork } from '../../common/application/unit-of-work';
import { WorkOrderRepository } from 'src/modules/orders/domain/work-order.repository';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { OrderPartsRepository } from 'src/modules/orders/domain/order-parts.repository';
import { OrderPart } from 'src/modules/orders/domain/order-part.entity';
import { InsufficientStockException } from '../../inventory/domain/exceptions/insufficient-stock.exception';
import { Actor } from '../../common/domain/actor';
import { OrderNotFoundException } from '../domain/exceptions/order-not-found.exception';
import { PartNotFoundException } from '../domain/exceptions/part-not-found.exception';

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
  }) {
    // Usamos la transacción para asegurar atomicidad
    return await this.unitOfWork.run(async () => {
      // 1. Buscar la orden y el repuesto
      // Se bloquean ambas filas: otro pedido sobre la misma orden o el mismo
      // repuesto espera, y nunca calcula con un stock o un total viejos.
      // Siempre en este orden, para que dos pedidos no se bloqueen entre sí.
      const order = await this.orderRepo.findByIdForUpdate(orderId);
      const part = await this.inventoryRepo.findByIdForUpdate(partId);

      if (!order) {
        throw new OrderNotFoundException(orderId);
      }
      order.ensureCanBeModifiedBy(actor);
      order.ensureCanAddParts();
      if (!part) {
        throw new PartNotFoundException(partId);
      }
      if (part.stock < quantity) {
        throw new InsufficientStockException(part.sku, part.stock, quantity);
      }

      // 2. Lógica de dominio: Descontar stock en memoria
      part.decreaseStock(quantity);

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
      const newTotal = Number(order.laborCost || 0) + partsTotal;

      // 6. Persistencia: Actualizar la orden con el nuevo monto
      order.updateTechnicalData({ totalAmount: newTotal });
      await this.orderRepo.update(order);

      return {
        message: 'Part added successfully',
        newTotal,
        currentStock: part.stock,
      };
    });
  }
}
