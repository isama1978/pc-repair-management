import { RecordedStockMovement } from '../../../domain/stock-movement';

export const toStockMovementResponse = (movement: RecordedStockMovement) => ({
  id: movement.id,
  partId: movement.partId,
  type: movement.type,
  quantity: movement.quantity,
  stockAfter: movement.stockAfter,
  reason: movement.reason ?? null,
  user: movement.user ?? null,
  orderId: movement.orderId ?? null,
  createdAt: movement.createdAt,
});
