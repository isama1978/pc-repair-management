import { ApiProperty } from '@nestjs/swagger';
import { OrderPart } from '../../../domain/order-part.entity';
import { OrderHistory } from '../../../domain/work-order-history.entity';
import { WorkOrderStatus } from '../../../domain/work-order-status';
import { WorkOrder } from '../../../domain/work-order.entity';

export class PersonResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, nullable: true, example: 'Clara Cliente' })
  fullName: string | null;
}

// Los campos sin valor se responden como null, para que siempre estén todos.
export class OrderResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    type: 'integer',
    example: 42,
    description: 'Número de orden.',
  })
  folio: number;

  @ApiProperty({ enum: WorkOrderStatus })
  status: WorkOrderStatus;

  @ApiProperty()
  client: PersonResponse;

  @ApiProperty({ type: PersonResponse, nullable: true })
  technician: PersonResponse | null;

  @ApiProperty({ example: 'Laptop' })
  equipmentType: string;

  @ApiProperty({ example: 'Dell' })
  brand: string;

  @ApiProperty({ type: String, nullable: true, example: 'Latitude 5420' })
  model: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'SN-12345' })
  serialNumber: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Tapa rayada' })
  aestheticCondition: string | null;

  @ApiProperty({ example: 'No enciende' })
  reportedFailure: string;

  @ApiProperty({ type: String, nullable: true, example: 'Fuente quemada' })
  technicalDiagnosis: string | null;

  @ApiProperty({ example: 150 })
  laborCost: number;

  @ApiProperty({ example: 235.5, description: 'Mano de obra más repuestos.' })
  totalAmount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: Date, nullable: true, description: 'Entrega prevista.' })
  deliveryDate: Date | null;

  @ApiProperty({ type: Date, nullable: true, description: 'Entrega real.' })
  deliveredAt: Date | null;

  @ApiProperty({ type: String, nullable: true })
  cancellationReason: string | null;
}

export class OrderPartResponse {
  @ApiProperty({
    format: 'uuid',
    description:
      'Identifica al repuesto dentro de la orden; se usa para quitarlo.',
  })
  id: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Id del repuesto en el inventario.',
  })
  partId: string;

  @ApiProperty({ type: String, nullable: true, example: 'Disco SSD 480GB' })
  partName: string | null;

  @ApiProperty({ type: 'integer', example: 1 })
  quantity: number;

  @ApiProperty({ example: 85.5, description: 'Precio al momento de usarlo.' })
  unitPrice: number;

  @ApiProperty({ example: 85.5 })
  subtotal: number;
}

export class OrderDetailResponse extends OrderResponse {
  @ApiProperty({ type: [OrderPartResponse] })
  parts: OrderPartResponse[];
}

/** Cada cambio guarda una copia de los datos de la orden en ese momento. */
export class OrderHistoryResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  orderId: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  userId: string | null;

  @ApiProperty({ enum: WorkOrderStatus, nullable: true })
  previousStatus: string | null;

  @ApiProperty({ enum: WorkOrderStatus })
  newStatus: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Diagnóstico terminado',
  })
  notes: string | null;

  @ApiProperty({ type: String, nullable: true })
  serialNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  aestheticCondition: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'No enciende' })
  reportedFailure: string | null;

  @ApiProperty({ type: String, nullable: true })
  technicalDiagnosis: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 150 })
  laborCost: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 150 })
  totalAmount: number | null;

  @ApiProperty()
  createdAt: Date;
}

export const toOrderResponse = (order: WorkOrder): OrderResponse => ({
  id: order.id!,
  folio: order.folio!,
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
  createdAt: order.createdAt!,
  updatedAt: order.updatedAt!,
  deliveryDate: order.deliveryDate ?? null,
  deliveredAt: order.deliveredAt ?? null,
  cancellationReason: order.cancellationReason ?? null,
});

export const toOrderPartResponse = (part: OrderPart): OrderPartResponse => ({
  id: part.id!,
  partId: part.partId,
  partName: part.partName ?? null,
  quantity: part.quantity,
  unitPrice: part.priceAtSnapshot,
  subtotal: part.subtotal,
});

export const toOrderDetailResponse = (
  order: WorkOrder,
  parts: OrderPart[],
): OrderDetailResponse => ({
  ...toOrderResponse(order),
  parts: parts.map(toOrderPartResponse),
});

export const toOrderHistoryResponse = (
  entry: OrderHistory,
): OrderHistoryResponse => ({
  id: entry.id!,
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
  createdAt: entry.createdAt!,
});
