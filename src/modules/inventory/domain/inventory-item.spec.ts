import { InventoryItem } from './inventory-item.entity';
import { StockMovementType } from './stock-movement';
//import { InvalidDomainValueException } from 'src/modules/common/domain/exceptions/InvalidDomainValueException';
import { InvalidDomainValueException } from '../../common/domain/exceptions/InvalidDomainValueException';

const entry = {
  type: StockMovementType.ENTRY,
  userId: 'u1',
  reason: 'Compra',
} as const;
const writeOff = {
  type: StockMovementType.WRITE_OFF,
  userId: 'u1',
  reason: 'Rotura',
} as const;

describe('InventoryItem Entity', () => {
  it('should throw an error if stock is negative', () => {
    const props = {
      sku: 'TEST-01',
      nameKey: 'Test Item',
      stock: -1, // ❌
      unitPrice: 100,
      minStockAlert: 5,
    };

    expect(() => new InventoryItem(props)).toThrow(InvalidDomainValueException);
  });

  it('should detect low stock correctly', () => {
    const item = new InventoryItem({
      sku: 'TEST-01',
      nameKey: 'Test',
      stock: 5,
      unitPrice: 10,
      minStockAlert: 5,
    });

    expect(item.isLowStock()).toBe(true);
  });

  it.each([0, -5, 1.5, NaN])('rechaza la cantidad %s al ajustar stock', (n) => {
    const item = new InventoryItem({
      sku: 'TEST-01',
      nameKey: 'Test',
      stock: 5,
      unitPrice: 10,
      minStockAlert: 0,
    });

    expect(() => item.addStock(n, entry)).toThrow(
      'QUANTITY_MUST_BE_GREATER_THAN_ZERO',
    );
    expect(() => item.decreaseStock(n, writeOff)).toThrow(
      'QUANTITY_MUST_BE_GREATER_THAN_ZERO',
    );
    expect(item.stock).toBe(5);
  });

  describe('movimientos', () => {
    const create = (stock = 5) =>
      InventoryItem.create(
        { sku: 'S', nameKey: 'RAM', stock, unitPrice: 10 },
        'u1',
      );
    const orderUse = {
      type: StockMovementType.ORDER_USE,
      userId: 'u1',
      orderId: 'o1',
    } as const;

    it('el alta registra el stock inicial, salvo que sea cero', () => {
      expect(create(5).newMovements).toEqual([
        {
          type: StockMovementType.INITIAL,
          userId: 'u1',
          quantity: 5,
          stockAfter: 5,
        },
      ]);
      expect(create(0).newMovements).toEqual([]);
    });

    it('todo cambio de stock deja un movimiento con el saldo', () => {
      const item = create(0);
      item.addStock(5, entry);
      item.decreaseStock(2, orderUse);

      expect(item.newMovements).toEqual([
        { ...entry, quantity: 5, stockAfter: 5 },
        { ...orderUse, quantity: 2, stockAfter: 3 },
      ]);
    });

    it('un cambio rechazado no deja movimiento', () => {
      const item = create(0);
      expect(() => item.decreaseStock(1, writeOff)).toThrow(
        'INSUFFICIENT_STOCK',
      );
      expect(item.newMovements).toEqual([]);
    });

    it('un ajuste manual exige un motivo', () => {
      expect(() => create().addStock(1, { ...entry, reason: ' ' })).toThrow(
        'STOCK_REASON_REQUIRED',
      );
    });

    it('un repuesto retirado no se usa ni se repone, pero acepta devoluciones', () => {
      const item = create(5);
      item.deactivate();

      expect(() => item.decreaseStock(1, orderUse)).toThrow('ITEM_INACTIVE');
      expect(() => item.addStock(1, entry)).toThrow('ITEM_INACTIVE');
      item.addStock(1, { ...orderUse, type: StockMovementType.ORDER_RETURN });
      expect(item.stock).toBe(6);

      item.activate();
      item.decreaseStock(1, orderUse);
      expect(item.stock).toBe(5);
    });

    it('editar no cambia el stock ni deja movimientos', () => {
      const item = create(0);
      item.update({ unitPrice: 20, minStockAlert: 0 });
      expect(item).toMatchObject({ stock: 0, unitPrice: 20, minStockAlert: 0 });
      expect(item.newMovements).toEqual([]);
    });
  });
});
