import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { InventoryItem } from '../domain/inventory-item.entity';
import { InventoryRepository } from '../domain/inventory.repository';
import { StockMovementType } from '../domain/stock-movement';
import { AdjustStockUseCase } from './adjust-stock.use-case';
import { CreateInventoryItemUseCase } from './create-inventory-item.use-case';
import { QueryInventoryUseCase } from './query-inventory.use-case';
import { UpdateInventoryItemUseCase } from './update-inventory-item.use-case';

const page = { page: 1, limit: 20 };

function setup() {
  const item = new InventoryItem({
    id: 'disco',
    sku: 'SSD',
    nameKey: 'Disco',
    stock: 5,
    unitPrice: 50,
    minStockAlert: 2,
  });
  const find = async (id: string) => (id === item.id ? item : null);
  const repository = {
    findById: find,
    findByIdForUpdate: find,
    save: jest.fn(async (created: InventoryItem) => created),
    update: jest.fn(async () => undefined),
    search: jest.fn(async () => ({ items: [item], total: 1 })),
    searchMovements: jest.fn(async () => ({ items: [], total: 0 })),
  } satisfies InventoryRepository;
  const unitOfWork: UnitOfWork = { run: (work) => work() };

  return {
    item,
    repository,
    adjust: new AdjustStockUseCase(unitOfWork, repository),
    create: new CreateInventoryItemUseCase(unitOfWork, repository),
    update: new UpdateInventoryItemUseCase(unitOfWork, repository),
    query: new QueryInventoryUseCase(repository),
  };
}

describe('Ajustar stock', () => {
  const command = { itemId: 'disco', reason: 'Recuento', userId: 'admin' };

  it.each([
    [StockMovementType.ENTRY, 8],
    [StockMovementType.WRITE_OFF, 2],
  ] as const)('%s de 3 unidades deja %s', async (type, stock) => {
    const { adjust, repository } = setup();
    const item = await adjust.execute({ ...command, type, quantity: 3 });

    expect(item.stock).toBe(stock);
    expect(item.newMovements).toEqual([
      {
        type,
        quantity: 3,
        stockAfter: stock,
        reason: 'Recuento',
        userId: 'admin',
      },
    ]);
    expect(repository.update).toHaveBeenCalledWith(item);
  });

  it.each([
    ['más que el stock', { quantity: 6 }, 'INSUFFICIENT_STOCK'],
    ['cantidad negativa', { quantity: -1 }, 'QUANTITY_MUST_BE_GREATER'],
    ['sin motivo', { quantity: 1, reason: ' ' }, 'STOCK_REASON_REQUIRED'],
    ['inexistente', { quantity: 1, itemId: 'x' }, 'ITEM_NOT_FOUND'],
  ])('%s: no guarda nada', async (_, change, error) => {
    const { adjust, repository } = setup();
    await expect(
      adjust.execute({
        ...command,
        type: StockMovementType.WRITE_OFF,
        ...change,
      }),
    ).rejects.toThrow(error);
    expect(repository.update).not.toHaveBeenCalled();
  });
});

describe('Administrar el catálogo', () => {
  it('el alta registra el stock inicial', async () => {
    const { create } = setup();
    const item = await create.execute(
      { sku: 'RAM', nameKey: 'Memoria', stock: 4, unitPrice: 10 },
      'admin',
    );

    expect(item.minStockAlert).toBe(2);
    expect(item.newMovements).toEqual([
      {
        type: StockMovementType.INITIAL,
        quantity: 4,
        stockAfter: 4,
        userId: 'admin',
      },
    ]);
  });

  it('edita solo lo indicado, sin movimientos de stock', async () => {
    const { update, repository } = setup();
    const item = await update.execute('disco', {
      sku: 'SSD-2',
      category: 'Almacenamiento',
      minStockAlert: 5,
    });

    expect(item).toMatchObject({
      sku: 'SSD-2',
      nameKey: 'Disco',
      category: 'Almacenamiento',
      unitPrice: 50,
      stock: 5,
    });
    expect(item.isLowStock()).toBe(true);
    expect(item.newMovements).toHaveLength(0);
    expect(repository.update).toHaveBeenCalledTimes(1);
  });

  it('retira y reincorpora un repuesto', async () => {
    const { update } = setup();
    expect((await update.setActive('disco', false)).isActive).toBe(false);
    expect((await update.setActive('disco', true)).isActive).toBe(true);
  });

  it.each([
    [{ unitPrice: -1 }, 'PRICE_CANNOT_BE_NEGATIVE'],
    [{ minStockAlert: -1 }, 'MIN_STOCK_CANNOT_BE_NEGATIVE'],
  ])('rechaza %p', async (data, error) => {
    const { update, repository } = setup();
    await expect(update.execute('disco', data)).rejects.toThrow(error);
    expect(repository.update).not.toHaveBeenCalled();
  });
});

describe('Consultar inventario', () => {
  it('pasa los filtros y la página al repositorio', async () => {
    const { query, repository, item } = setup();

    expect(await query.search({ lowStock: true }, page)).toEqual({
      items: [item],
      total: 1,
    });
    await query.searchMovements({ partId: 'disco' }, page);
    expect(repository.search).toHaveBeenCalledWith({ lowStock: true }, page);
    expect(repository.searchMovements).toHaveBeenCalledWith(
      { partId: 'disco' },
      page,
    );
  });

  it('informa si el repuesto no existe', async () => {
    const { query, update, item } = setup();
    expect(await query.findById('disco')).toBe(item);
    await expect(query.findById('x')).rejects.toThrow('ITEM_NOT_FOUND');
    await expect(update.execute('x', {})).rejects.toThrow('ITEM_NOT_FOUND');
  });
});
