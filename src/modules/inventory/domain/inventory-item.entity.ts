import { InvalidDomainValueException } from '../../../shared/domain/exceptions/invalid-domain-value.exception';
import { ensureValidQuantity } from '../../../shared/domain/quantity';
import { InsufficientStockException } from './exceptions/insufficient-stock.exception';
import { ItemInactiveException } from './exceptions/item-inactive.exception';
import {
  StockChange,
  StockMovement,
  StockMovementType,
} from './stock-movement';

const DEFAULT_MIN_STOCK = 2;

export interface InventoryProps {
  id?: string;
  sku: string;
  nameKey: string;
  category?: string;
  stock: number;
  unitPrice: number;
  minStockAlert: number;
  isActive?: boolean;
  updatedAt?: Date;
}

/** Datos editables. El stock no está: solo cambia con movimientos. */
export type InventoryItemData = Pick<
  InventoryProps,
  'sku' | 'nameKey' | 'category' | 'unitPrice' | 'minStockAlert'
>;

export type NewInventoryItem = Omit<InventoryItemData, 'minStockAlert'> & {
  stock: number;
  minStockAlert?: number;
};

const ensureValidAmounts = (data: Partial<InventoryItemData>) => {
  if (data.unitPrice !== undefined && data.unitPrice < 0) {
    throw new InvalidDomainValueException('PRICE_CANNOT_BE_NEGATIVE');
  }
  if (data.minStockAlert !== undefined && data.minStockAlert < 0) {
    throw new InvalidDomainValueException('MIN_STOCK_CANNOT_BE_NEGATIVE');
  }
};

export class InventoryItem {
  private props: InventoryProps;
  private readonly movements: StockMovement[] = [];

  constructor(props: InventoryProps) {
    if (props.stock < 0) {
      throw new InvalidDomainValueException('STOCK_CANNOT_BE_NEGATIVE');
    }
    ensureValidAmounts(props);
    this.props = { ...props };
  }

  /** Da de alta un repuesto. El constructor se usa para los que ya existen. */
  static create(data: NewInventoryItem, userId: string): InventoryItem {
    const item = new InventoryItem({
      ...data,
      minStockAlert: data.minStockAlert ?? DEFAULT_MIN_STOCK,
    });
    if (item.stock > 0) {
      item.record(item.stock, { type: StockMovementType.INITIAL, userId });
    }
    return item;
  }

  get id() {
    return this.props.id;
  }
  get sku() {
    return this.props.sku;
  }
  get nameKey() {
    return this.props.nameKey;
  }
  get category() {
    return this.props.category;
  }
  get stock() {
    return this.props.stock;
  }
  get unitPrice() {
    return this.props.unitPrice;
  }
  get minStockAlert() {
    return this.props.minStockAlert;
  }
  get isActive() {
    return this.props.isActive ?? true;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  /** Movimientos hechos sobre esta instancia. Se guardan junto con el stock. */
  get newMovements(): readonly StockMovement[] {
    return this.movements;
  }

  public addStock(
    quantity: number,
    change: StockChange<
      StockMovementType.ENTRY | StockMovementType.ORDER_RETURN
    >,
  ): void {
    ensureValidQuantity(quantity);
    // Una orden puede devolver un repuesto que se retiró mientras lo usaba.
    if (change.type !== StockMovementType.ORDER_RETURN) this.ensureActive();

    this.props.stock += quantity;
    this.record(quantity, change);
  }

  public decreaseStock(
    quantity: number,
    change: StockChange<
      StockMovementType.WRITE_OFF | StockMovementType.ORDER_USE
    >,
  ): void {
    ensureValidQuantity(quantity);
    this.ensureActive();
    if (this.props.stock < quantity) {
      throw new InsufficientStockException(
        this.props.sku,
        this.props.stock,
        quantity,
      );
    }

    this.props.stock -= quantity;
    this.record(quantity, change);
  }

  public isLowStock(): boolean {
    return this.props.stock <= this.props.minStockAlert;
  }

  public update(data: Partial<InventoryItemData>): void {
    ensureValidAmounts(data);
    const { sku, nameKey, category, unitPrice, minStockAlert } = data;

    if (sku !== undefined) this.props.sku = sku;
    if (nameKey !== undefined) this.props.nameKey = nameKey;
    if (category !== undefined) this.props.category = category;
    if (unitPrice !== undefined) this.props.unitPrice = unitPrice;
    if (minStockAlert !== undefined) this.props.minStockAlert = minStockAlert;
    this.touch();
  }

  /** Lo retira del catálogo. Las órdenes que ya lo usaron lo conservan. */
  public deactivate(): void {
    this.props.isActive = false;
    this.touch();
  }

  public activate(): void {
    this.props.isActive = true;
    this.touch();
  }

  private ensureActive(): void {
    if (!this.isActive) throw new ItemInactiveException(this.sku);
  }

  private record(
    quantity: number,
    change: StockChange<StockMovementType>,
  ): void {
    const isManual =
      change.type === StockMovementType.ENTRY ||
      change.type === StockMovementType.WRITE_OFF;
    if (isManual && !change.reason?.trim()) {
      throw new InvalidDomainValueException('STOCK_REASON_REQUIRED');
    }

    this.movements.push({ ...change, quantity, stockAfter: this.stock });
    this.touch();
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }
}
