import { OrderPart } from '../../../domain/order-part.entity';
import { OrderHistory } from '../../../domain/work-order-history.entity';
import { WorkOrder } from '../../../domain/work-order.entity';

// Los campos sin valor se responden como null, para que siempre estén todos.

export const toOrderResponse = (order: WorkOrder) => ({
  id: order.id,
  folio: order.folio,
  status: order.status,
  client: { id: order.clientId, fullName: order.clientName ?? null },
  technician: order.technicianId
    ? { id: order.technicianId, fullName: order.technicianName ?? null }
    : null,
  equipmentType: order.equipmentType,
  brand: order.brand,
  model: order.model ?? null,
  serialNumber: order.serialNumber ?? null,
  aestheticCondition: order.aestheticCondition ?? null,
  reportedFailure: order.reportedFailure,
  technicalDiagnosis: order.technicalDiagnosis ?? null,
  laborCost: order.laborCost ?? 0,
  totalAmount: order.totalAmount ?? 0,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  deliveryDate: order.deliveryDate ?? null,
  deliveredAt: order.deliveredAt ?? null,
  cancellationReason: order.cancellationReason ?? null,
});

export const toOrderPartResponse = (part: OrderPart) => ({
  id: part.id,
  partId: part.partId,
  partName: part.partName ?? null,
  quantity: part.quantity,
  unitPrice: part.priceAtSnapshot,
  subtotal: part.subtotal,
});

export const toOrderDetailResponse = (
  order: WorkOrder,
  parts: OrderPart[],
) => ({
  ...toOrderResponse(order),
  parts: parts.map(toOrderPartResponse),
});

export const toOrderHistoryResponse = (entry: OrderHistory) => ({
  id: entry.id,
  orderId: entry.orderId,
  userId: entry.userId ?? null,
  previousStatus: entry.previousStatus ?? null,
  newStatus: entry.newStatus,
  notes: entry.notes ?? null,
  serialNumber: entry.serialNumber ?? null,
  aestheticCondition: entry.aestheticCondition ?? null,
  reportedFailure: entry.reportedFailure ?? null,
  technicalDiagnosis: entry.technicalDiagnosis ?? null,
  laborCost: entry.laborCost ?? null,
  totalAmount: entry.totalAmount ?? null,
  createdAt: entry.createdAt,
});
