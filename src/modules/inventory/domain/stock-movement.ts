export enum StockMovementType {
  INITIAL = 'STOCK_INICIAL',
  ENTRY = 'INGRESO',
  WRITE_OFF = 'EGRESO',
  ORDER_USE = 'USO_EN_ORDEN',
  ORDER_RETURN = 'DEVOLUCION_DE_ORDEN',
}

/** Quién cambia el stock y por qué. */
export interface StockChange<T extends StockMovementType> {
  type: T;
  userId: string;
  reason?: string;
  orderId?: string;
}

export interface StockMovement extends StockChange<StockMovementType> {
  quantity: number;
  /** Stock que quedó después del movimiento. */
  stockAfter: number;
}

/** Movimiento ya guardado, tal como se consulta. */
export interface RecordedStockMovement extends Omit<StockMovement, 'userId'> {
  id: string;
  partId: string;
  /** Falta si el usuario fue eliminado. */
  user?: { id: string; fullName: string };
  createdAt: Date;
}
