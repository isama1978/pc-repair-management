import { Page, PageRequest } from '../../../shared/domain/page';
import { InventoryItem } from './inventory-item.entity';
import { RecordedStockMovement } from './stock-movement';

export interface InventoryFilters {
  /** Parte del SKU o del nombre. */
  search?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
}

export interface MovementFilters {
  partId?: string;
  orderId?: string;
}

export abstract class InventoryRepository {
  abstract findById(id: string): Promise<InventoryItem | null>;
  /** Bloquea el repuesto hasta que termine la transacción. Usar dentro de UnitOfWork. */
  abstract findByIdForUpdate(id: string): Promise<InventoryItem | null>;
  abstract search(
    filters: InventoryFilters,
    page: PageRequest,
  ): Promise<Page<InventoryItem>>;
  /** Guarda también los movimientos de stock. Usar dentro de UnitOfWork. */
  abstract save(item: InventoryItem): Promise<InventoryItem>;
  /** Guarda también los movimientos de stock. Usar dentro de UnitOfWork. */
  abstract update(item: InventoryItem): Promise<void>;
  abstract searchMovements(
    filters: MovementFilters,
    page: PageRequest,
  ): Promise<Page<RecordedStockMovement>>;
}
