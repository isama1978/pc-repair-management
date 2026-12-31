export enum WorkOrderStatus {
  RECEIVED = 'RECIBIDO',
  DIAGNOSING = 'DIAGNOSTICANDO',
  BUDGETED = 'PRESUPUESTADO',
  WAITING_PARTS = 'ESPERANDO_REPUESTO',
  REPAIRING = 'REPARANDO',
  TESTING = 'TESTEANDO',
  READY = 'LISTO',
  DELIVERED = 'ENTREGADO',
  CANCELLED = 'CANCELADO',
}

const S = WorkOrderStatus;

/** Máquina de estados de la orden. Un estado sin destinos es final. */
export const STATUS_TRANSITIONS: Record<
  WorkOrderStatus,
  readonly WorkOrderStatus[]
> = {
  [S.RECEIVED]: [S.DIAGNOSING, S.CANCELLED],
  [S.DIAGNOSING]: [S.BUDGETED, S.CANCELLED],
  // Aprobado, a revisar o rechazado por el cliente.
  [S.BUDGETED]: [S.REPAIRING, S.WAITING_PARTS, S.DIAGNOSING, S.CANCELLED],
  [S.WAITING_PARTS]: [S.REPAIRING, S.CANCELLED],
  [S.REPAIRING]: [S.TESTING, S.WAITING_PARTS, S.CANCELLED],
  [S.TESTING]: [S.READY, S.REPAIRING, S.CANCELLED],
  [S.READY]: [S.DELIVERED, S.REPAIRING],
  [S.DELIVERED]: [],
  [S.CANCELLED]: [],
};

export const STATUSES_ACCEPTING_PARTS: readonly WorkOrderStatus[] = [
  S.DIAGNOSING,
  S.BUDGETED,
  S.WAITING_PARTS,
  S.REPAIRING,
  S.TESTING,
];
