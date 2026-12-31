/* WORK ORDER REPOSITORY INTERFACE
   This is a "Port" in Hexagonal Architecture.
   It defines HOW we interact with the storage without caring IF it is Postgres, 
   an external API, or a simple Memory Map.
*/

import { PageRequest } from '../../common/domain/page';
import { OrderHistory } from './work-order-history.entity';
import { WorkOrder, WorkOrderStatus } from './work-order.entity';

/** Los filtros se combinan entre sí. Sin filtros se devuelven todas. */
export interface OrderFilters {
  status?: WorkOrderStatus;
  technicianId?: string;
  clientDni?: string;
  serialNumber?: string;
  createdFrom?: Date;
  createdTo?: Date;
}

export interface OrderPageRequest extends PageRequest {
  /** Orden por folio. */
  direction: 'asc' | 'desc';
}

export interface OrderPage {
  orders: WorkOrder[];
  /** Cantidad de órdenes que cumplen los filtros, en todas las páginas. */
  total: number;
}

export abstract class WorkOrderRepository {
  /** Guarda una orden nueva y devuelve su id. */
  abstract save(order: WorkOrder): Promise<string>;
  abstract findById(id: string): Promise<WorkOrder | null>;
  /** Bloquea la orden hasta que termine la transacción. Usar dentro de UnitOfWork. */
  abstract findByIdForUpdate(id: string): Promise<WorkOrder | null>;
  abstract search(
    filters: OrderFilters,
    page: OrderPageRequest,
  ): Promise<OrderPage>;
  abstract update(order: WorkOrder): Promise<void>;
  abstract saveHistory(history: OrderHistory): Promise<void>;
  abstract findHistoryByOrderId(orderId: string): Promise<OrderHistory[]>;
}

// Token for Dependency Injection in NestJS
export const WORK_ORDER_REPOSITORY = 'WORK_ORDER_REPOSITORY';
