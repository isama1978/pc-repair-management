import { ApiProperty } from '@nestjs/swagger';
import {
  RecordedStockMovement,
  StockMovementType,
} from '../../../domain/stock-movement';

export class MovementUserResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ada Admin' })
  fullName: string;
}

export class StockMovementResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  partId: string;

  @ApiProperty({ enum: StockMovementType })
  type: StockMovementType;

  @ApiProperty({ type: 'integer', example: 2 })
  quantity: number;

  @ApiProperty({
    type: 'integer',
    example: 5,
    description: 'Stock que quedó después del movimiento.',
  })
  stockAfter: number;

  @ApiProperty({ type: String, nullable: true, example: 'Compra a proveedor' })
  reason: string | null;

  @ApiProperty({ type: MovementUserResponse, nullable: true })
  user: MovementUserResponse | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  orderId: string | null;

  @ApiProperty()
  createdAt: Date;
}

export const toStockMovementResponse = (
  movement: RecordedStockMovement,
): StockMovementResponse => ({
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
