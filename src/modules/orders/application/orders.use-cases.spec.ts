import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { UserRole } from '../../../shared/domain/user-role';
import { InventoryItem } from '../../inventory/domain/inventory-item.entity';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { StockMovementType } from '../../inventory/domain/stock-movement';
import { OrderPart } from '../domain/order-part.entity';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { OrderHistory } from '../domain/work-order-history.entity';
import { WorkOrderStatus as S } from '../domain/work-order-status';
import { WorkOrder } from '../domain/work-order.entity';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { AddPartToOrderUseCase } from './add-part-to-order.use-case';
import { CancelOrderUseCase } from './cancel-order.use-case';
import { ChangeOrderStatusUseCase } from './change-order-status.use-case';
import { CreateOrderUseCase } from './create-order.use-case';
import { DeliverOrderUseCase } from './deliver-order.use-case';
import { EditOrderUseCase } from './edit-order.use-case';
import { GetOrderHistoryUseCase } from './get-order-history.use-case';
import { GetOrderPartsUseCase } from './get-order-parts.use-case';
import { GetOrderUseCase } from './get-order.use-case';
import { RemovePartFromOrderUseCase } from './remove-part-from-order.use-case';
import { SearchOrdersUseCase } from './search-orders.use-case';

const TECH = { userId: 'tech', role: UserRole.TECH };
const OTHER = { userId: 'otro', role: UserRole.TECH };
const ADMIN = { userId: 'admin', role: UserRole.ADMIN };

/** Repositorios en memoria. "log" registra cada acceso, para verificar el orden. */
function setup(status: S = S.DIAGNOSING) {
  const log: string[] = [];
  const history: OrderHistory[] = [];
  const parts: OrderPart[] = [];
  const items = ['disco', 'ram'].map(
    (id) =>
      new InventoryItem({
        id,
        sku: id.toUpperCase(),
        nameKey: `Repuesto ${id}`,
        stock: 10,
        unitPrice: 50.1,
        minStockAlert: 2,
      }),
  );
  const orders = [
    new WorkOrder({
      id: 'o1',
      clientId: 'c1',
      technicianId: TECH.userId,
      equipmentType: 'PC',
      brand: 'Dell',
      reportedFailure: 'No enciende',
      laborCost: 100,
      totalAmount: 100,
      status,
    }),
  ];

  const orderRepo: WorkOrderRepository = {
    save: async (order) => {
      orders.push(order);
      return 'nueva';
    },
    findById: async (id) => orders.find((order) => order.id === id) ?? null,
    findByIdForUpdate: async (id) => {
      log.push(`bloquea orden ${id}`);
      return orders.find((order) => order.id === id) ?? null;
    },
    search: async () => ({ orders, total: orders.length }),
    update: async (order) => {
      log.push(`guarda orden ${order.id}`);
    },
    saveHistory: async (entry) => {
      history.push(entry);
    },
    findHistoryByOrderId: async (id) =>
      history.filter((entry) => entry.orderId === id),
  };
  const partsRepo: OrderPartsRepository = {
    addPart: async (part) => {
      const { orderId, partId, quantity, priceAtSnapshot, partName } = part;
      parts.push(
        new OrderPart({
          id: `op${parts.length + 1}`,
          orderId,
          partId,
          quantity,
          priceAtSnapshot,
          partName,
        }),
      );
    },
    findById: async (id) => parts.find((part) => part.id === id) ?? null,
    findByOrderId: async (id) => parts.filter((part) => part.orderId === id),
    removePart: async (id) => {
      parts.splice(
        parts.findIndex((part) => part.id === id),
        1,
      );
    },
    sumTotalByOrderId: async (id) =>
      parts
        .filter((part) => part.orderId === id)
        .reduce((sum, part) => sum + part.subtotal, 0),
  };
  const inventoryRepo = {
    findByIdForUpdate: async (id: string) => {
      log.push(`bloquea repuesto ${id}`);
      return items.find((item) => item.id === id) ?? null;
    },
    update: async (item: InventoryItem) => {
      log.push(`guarda repuesto ${item.id}`);
    },
  } as unknown as InventoryRepository;
  const unitOfWork: UnitOfWork = { run: (work) => work() };

  const addPart = new AddPartToOrderUseCase(
    unitOfWork,
    orderRepo,
    inventoryRepo,
    partsRepo,
  );
  return {
    log,
    history,
    parts,
    orders,
    order: orders[0],
    disco: items[0],
    ram: items[1],
    add: (quantity = 2, partId = 'disco', actor = TECH, orderId = 'o1') =>
      addPart.execute({ orderId, partId, quantity, actor }),
    remove: new RemovePartFromOrderUseCase(
      unitOfWork,
      orderRepo,
      inventoryRepo,
      partsRepo,
    ),
    cancel: new CancelOrderUseCase(
      unitOfWork,
      orderRepo,
      inventoryRepo,
      partsRepo,
    ),
    create: new CreateOrderUseCase(unitOfWork, orderRepo),
    edit: new EditOrderUseCase(unitOfWork, orderRepo, partsRepo),
    changeStatus: new ChangeOrderStatusUseCase(unitOfWork, orderRepo),
    deliver: new DeliverOrderUseCase(unitOfWork, orderRepo),
    getOrder: new GetOrderUseCase(orderRepo, partsRepo),
    getParts: new GetOrderPartsUseCase(orderRepo, partsRepo),
    getHistory: new GetOrderHistoryUseCase(orderRepo),
    search: new SearchOrdersUseCase(orderRepo),
  };
}

const wasSaved = ({ log, history }: ReturnType<typeof setup>) =>
  history.length > 0 || log.some((entry) => entry.startsWith('guarda'));

describe('Registrar una orden', () => {
  const data = {
    clientId: 'c1',
    technicianId: TECH.userId,
    equipmentType: 'PC',
    brand: 'HP',
    reportedFailure: 'No enciende',
    laborCost: 30,
  };

  it('devuelve su id y deja el alta en el historial', async () => {
    const test = setup();

    expect(await test.create.execute(data, 'Sin cargador')).toBe('nueva');
    expect(test.orders[1]).toMatchObject({
      status: S.RECEIVED,
      totalAmount: 30,
    });
    expect(test.history[0]).toMatchObject({
      orderId: 'nueva',
      userId: TECH.userId,
      previousStatus: undefined,
      newStatus: S.RECEIVED,
      notes: 'Sin cargador',
      totalAmount: 30,
    });
  });

  it('sin nota usa una por defecto', async () => {
    const test = setup();
    await test.create.execute(data);
    expect(test.history[0].notes).toBe('Orden registrada');
  });

  it('no guarda una orden inválida', async () => {
    const test = setup();
    await expect(
      test.create.execute({ ...data, laborCost: -1 }),
    ).rejects.toThrow('LABOR_COST_CANNOT_BE_NEGATIVE');
    expect(test.orders).toHaveLength(1);
    expect(wasSaved(test)).toBe(false);
  });
});

describe('Editar una orden', () => {
  it('recalcula el total con los repuestos y no cambia el estado', async () => {
    const test = setup();
    await test.add(2);
    await test.edit.execute(
      'o1',
      TECH,
      { technicalDiagnosis: 'Disco dañado', laborCost: 20 },
      'Diagnóstico',
    );

    expect(test.order).toMatchObject({
      technicalDiagnosis: 'Disco dañado',
      totalAmount: 120.2,
      status: S.DIAGNOSING,
    });
    expect(test.history.at(-1)).toMatchObject({
      previousStatus: S.DIAGNOSING,
      newStatus: S.DIAGNOSING,
      notes: 'Diagnóstico',
      technicalDiagnosis: 'Disco dañado',
      laborCost: 20,
      totalAmount: 120.2,
    });
  });

  it.each([
    [S.DELIVERED, 'CANNOT_UPDATE_DELIVERED_ORDER'],
    [S.CANCELLED, 'CANNOT_UPDATE_CANCELLED_ORDER'],
  ])('rechaza una orden en %s', async (status, error) => {
    const test = setup(status);
    await expect(
      test.edit.execute('o1', ADMIN, { laborCost: 1 }, 'nota'),
    ).rejects.toThrow(error);
    expect(wasSaved(test)).toBe(false);
  });
});

describe('Cambiar el estado y entregar', () => {
  it('registra el estado anterior, el nuevo y quién lo cambió', async () => {
    const test = setup();
    await test.changeStatus.execute('o1', ADMIN, S.BUDGETED, 'Enviado');

    expect(test.order.status).toBe(S.BUDGETED);
    expect(test.history[0]).toMatchObject({
      userId: ADMIN.userId,
      previousStatus: S.DIAGNOSING,
      newStatus: S.BUDGETED,
      notes: 'Enviado',
    });
  });

  it('una transición inválida no guarda nada', async () => {
    const test = setup();
    await expect(
      test.changeStatus.execute('o1', TECH, S.READY, 'nota'),
    ).rejects.toThrow('INVALID_STATUS_TRANSITION');
    expect(wasSaved(test)).toBe(false);
  });

  it('entrega una orden lista', async () => {
    const test = setup(S.READY);
    await test.deliver.execute('o1', TECH);

    expect(test.order.deliveredAt).toBeInstanceOf(Date);
    expect(test.history[0]).toMatchObject({
      previousStatus: S.READY,
      newStatus: S.DELIVERED,
      notes: 'Equipo entregado al cliente',
    });
  });

  it('no entrega una orden que no está lista', async () => {
    const test = setup(S.TESTING);
    await expect(test.deliver.execute('o1', TECH)).rejects.toThrow(
      'INVALID_STATUS_TRANSITION',
    );
    expect(wasSaved(test)).toBe(false);
  });
});

describe('Repuestos de una orden', () => {
  it('al agregar descuenta stock, congela el precio y suma al total', async () => {
    const test = setup();
    await test.add(2);
    test.disco.update({ unitPrice: 999 });

    expect(test.disco.stock).toBe(8);
    expect(test.disco.newMovements).toEqual([
      {
        type: StockMovementType.ORDER_USE,
        userId: TECH.userId,
        orderId: 'o1',
        quantity: 2,
        stockAfter: 8,
      },
    ]);
    expect(test.parts[0]).toMatchObject({
      partId: 'disco',
      partName: 'Repuesto disco',
      priceAtSnapshot: 50.1,
      subtotal: 100.2,
    });
    expect(test.order.totalAmount).toBe(200.2);
    expect(test.history[0].notes).toBe('Repuesto agregado: Repuesto disco × 2');
  });

  it('bloquea primero la orden y después el repuesto', async () => {
    const test = setup();
    await test.add();
    expect(test.log.slice(0, 2)).toEqual([
      'bloquea orden o1',
      'bloquea repuesto disco',
    ]);
  });

  it.each([
    ['sin stock', S.DIAGNOSING, 11, 'disco', 'INSUFFICIENT_STOCK'],
    ['cantidad cero', S.DIAGNOSING, 0, 'disco', 'QUANTITY_MUST_BE_GREATER'],
    ['repuesto inexistente', S.DIAGNOSING, 1, 'x', 'ITEM_NOT_FOUND'],
    ['antes del diagnóstico', S.RECEIVED, 1, 'disco', 'CANNOT_CHANGE_PARTS'],
  ])('%s: rechaza y no guarda nada', async (_, status, quantity, id, error) => {
    const test = setup(status);
    await expect(test.add(quantity, id)).rejects.toThrow(error);
    expect(test.disco.stock).toBe(10);
    expect(test.parts).toHaveLength(0);
    expect(wasSaved(test)).toBe(false);
  });

  it('al quitar uno devuelve el stock y corrige el total', async () => {
    const test = setup();
    await test.add(2);
    await test.add(1, 'ram');
    await test.remove.execute({
      orderId: 'o1',
      orderPartId: 'op1',
      actor: TECH,
    });

    expect([test.disco.stock, test.ram.stock]).toEqual([10, 9]);
    expect(test.parts.map((part) => part.partId)).toEqual(['ram']);
    expect(test.order.totalAmount).toBe(150.1);
    expect(test.history.at(-1)!.notes).toBe(
      'Repuesto quitado: Repuesto disco × 2',
    );
  });

  it('no quita un repuesto inexistente ni el de otra orden', async () => {
    const test = setup();
    test.parts.push(
      new OrderPart({
        id: 'ajeno',
        orderId: 'o2',
        partId: 'disco',
        quantity: 1,
        priceAtSnapshot: 1,
      }),
    );
    for (const orderPartId of ['x', 'ajeno']) {
      await expect(
        test.remove.execute({ orderId: 'o1', orderPartId, actor: TECH }),
      ).rejects.toThrow('ORDER_PART_NOT_FOUND');
    }
    expect(test.disco.stock).toBe(10);
    expect(wasSaved(test)).toBe(false);
  });
});

describe('Cancelar una orden', () => {
  it('devuelve todos los repuestos y cobra solo la mano de obra', async () => {
    const test = setup();
    await test.add(1, 'ram');
    await test.add(2, 'disco');
    test.log.length = 0;
    await test.cancel.execute('o1', TECH, ' Sin arreglo ');

    expect([test.disco.stock, test.ram.stock]).toEqual([10, 10]);
    expect(test.disco.newMovements.at(-1)).toMatchObject({
      type: StockMovementType.ORDER_RETURN,
      quantity: 2,
      reason: 'Sin arreglo',
    });
    expect(test.parts).toHaveLength(0);
    expect(test.order).toMatchObject({
      status: S.CANCELLED,
      totalAmount: 100,
      cancellationReason: 'Sin arreglo',
    });
    expect(test.history.at(-1)).toMatchObject({
      previousStatus: S.DIAGNOSING,
      newStatus: S.CANCELLED,
      notes: 'Sin arreglo',
    });
    // Siempre en el mismo orden, sin importar cómo se agregaron.
    expect(test.log.filter((entry) => entry.startsWith('bloquea'))).toEqual([
      'bloquea orden o1',
      'bloquea repuesto disco',
      'bloquea repuesto ram',
    ]);
  });

  it('una orden lista no se cancela y conserva sus repuestos', async () => {
    const test = setup(S.READY);
    await expect(test.cancel.execute('o1', TECH, 'motivo')).rejects.toThrow(
      'INVALID_STATUS_TRANSITION',
    );
    expect(wasSaved(test)).toBe(false);
  });
});

describe('Reglas comunes a todas las modificaciones', () => {
  type Test = ReturnType<typeof setup>;
  const operations: [
    string,
    (test: Test, id: string, actor: typeof TECH) => Promise<unknown>,
  ][] = [
    ['editar', (t, id, actor) => t.edit.execute(id, actor, {}, 'nota')],
    [
      'cambiar estado',
      (t, id, actor) => t.changeStatus.execute(id, actor, S.BUDGETED, 'nota'),
    ],
    ['entregar', (t, id, actor) => t.deliver.execute(id, actor)],
    ['cancelar', (t, id, actor) => t.cancel.execute(id, actor, 'motivo')],
    ['agregar repuesto', (t, id, actor) => t.add(1, 'disco', actor, id)],
    [
      'quitar repuesto',
      (t, id, actor) =>
        t.remove.execute({ orderId: id, orderPartId: 'op1', actor }),
    ],
  ];

  it.each(operations)('%s: no lo hace otro técnico', async (_, run) => {
    const test = setup();
    await expect(run(test, 'o1', OTHER)).rejects.toThrow(
      'ORDER_NOT_ASSIGNED_TO_USER',
    );
    expect(wasSaved(test)).toBe(false);
  });

  it.each(operations)('%s: la orden debe existir', async (_, run) => {
    await expect(run(setup(), 'x', ADMIN)).rejects.toThrow('ORDER_NOT_FOUND');
  });
});

describe('Consultar órdenes', () => {
  it('devuelve la orden, sus repuestos y su historial', async () => {
    const test = setup();
    await test.add(1);

    const { order, parts } = await test.getOrder.execute('o1');
    expect(order).toBe(test.order);
    expect(parts).toEqual(test.parts);
    expect(await test.getParts.execute('o1')).toEqual(test.parts);
    expect(await test.getHistory.execute('o1')).toEqual(test.history);
    expect(
      await test.search.execute({}, { page: 1, limit: 20, direction: 'desc' }),
    ).toEqual({ orders: test.orders, total: 1 });
  });

  it('informa si la orden no existe', async () => {
    const test = setup();
    for (const query of [test.getOrder, test.getParts, test.getHistory]) {
      await expect(query.execute('x')).rejects.toThrow('ORDER_NOT_FOUND');
    }
  });
});
