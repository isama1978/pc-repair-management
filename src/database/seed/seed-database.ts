import { INestApplicationContext } from '@nestjs/common';
import { CreateUserUseCase } from '../../modules/auth/application/create-user.use-case';
import { UserRepository } from '../../modules/auth/domain/user.repository';
import { CreateClientUseCase } from '../../modules/clients/application/create-client.use-case';
import { ClientRepository } from '../../modules/clients/domain/client.repository';
import { CreateInventoryItemUseCase } from '../../modules/inventory/application/create-inventory-item.use-case';
import { InventoryRepository } from '../../modules/inventory/domain/inventory.repository';
import { AddPartToOrderUseCase } from '../../modules/orders/application/add-part-to-order.use-case';
import { CancelOrderUseCase } from '../../modules/orders/application/cancel-order.use-case';
import { ChangeOrderStatusUseCase } from '../../modules/orders/application/change-order-status.use-case';
import { CreateOrderUseCase } from '../../modules/orders/application/create-order.use-case';
import { DeliverOrderUseCase } from '../../modules/orders/application/deliver-order.use-case';
import { EditOrderUseCase } from '../../modules/orders/application/edit-order.use-case';
import { WorkOrderStatus as S } from '../../modules/orders/domain/work-order-status';
import { WorkOrderRepository } from '../../modules/orders/domain/work-order.repository';
import { UnitOfWork } from '../../shared/application/unit-of-work';
import { Actor } from '../../shared/domain/actor';
import { ADMIN, CLIENTS, DemoOrder, ORDERS, USERS } from './demo-data';
import { INVENTORY } from './inventory';

export type SeedSummary = Record<
  'users' | 'clients' | 'inventory' | 'orders',
  number
>;

/** Estados por los que pasa una orden después del diagnóstico. */
const NEXT_STATUSES: Partial<Record<S, S[]>> = {
  [S.BUDGETED]: [S.BUDGETED],
  [S.WAITING_PARTS]: [S.BUDGETED, S.WAITING_PARTS],
  [S.REPAIRING]: [S.BUDGETED, S.REPAIRING],
  [S.TESTING]: [S.BUDGETED, S.REPAIRING, S.TESTING],
  [S.READY]: [S.BUDGETED, S.REPAIRING, S.TESTING, S.READY],
  [S.DELIVERED]: [S.BUDGETED, S.REPAIRING, S.TESTING, S.READY],
  [S.CANCELLED]: [S.BUDGETED],
};

const NOTES: Partial<Record<S, string>> = {
  [S.BUDGETED]: 'Presupuesto enviado al cliente',
  [S.WAITING_PARTS]: 'Aprobado; se encargó el repuesto',
  [S.REPAIRING]: 'Presupuesto aprobado',
  [S.TESTING]: 'Reparación terminada',
  [S.READY]: 'Pruebas correctas; se avisó al cliente',
};

/**
 * Carga los datos de demostración con los casos de uso de la aplicación: así
 * cumplen las reglas y generan historial y movimientos de stock.
 * Solo agrega lo que falta; nunca modifica lo que ya existe.
 */
export async function seedDatabase(
  app: INestApplicationContext,
  password: string,
): Promise<SeedSummary> {
  const get = <T>(token: abstract new (...args: never[]) => T): T =>
    app.get<T>(token, { strict: false });

  const users = get(UserRepository);
  const clients = get(ClientRepository);
  const inventory = get(InventoryRepository);
  const orders = get(WorkOrderRepository);
  const created: SeedSummary = {
    users: 0,
    clients: 0,
    inventory: 0,
    orders: 0,
  };

  const findActor = async (email: string): Promise<Actor> => {
    const user = await users.findByEmail(email);
    if (!user) throw new Error(`Falta el usuario ${email}`);
    return { userId: user.id!, role: user.role };
  };
  const findClient = async (dni: string) =>
    (await clients.search({ dni }, { page: 1, limit: 1 })).items[0];
  const findItem = async (sku: string) => {
    const { items } = await inventory.search(
      { search: sku, includeInactive: true },
      { page: 1, limit: 100 },
    );
    return items.find((item) => item.sku === sku);
  };

  for (const user of USERS) {
    if (await users.findByEmail(user.email)) continue;
    await get(CreateUserUseCase).execute({ ...user, password });
    created.users++;
  }
  for (const client of CLIENTS) {
    if (await findClient(client.dni)) continue;
    await get(CreateClientUseCase).execute(client);
    created.clients++;
  }
  const admin = await findActor(ADMIN.email);
  for (const item of INVENTORY) {
    if (await findItem(item.sku)) continue;
    await get(CreateInventoryItemUseCase).execute(item, admin.userId);
    created.inventory++;
  }

  const createOrder = async (demo: DemoOrder) => {
    const actor = await findActor(demo.technician);
    const client = await findClient(demo.clientDni);
    const id = await get(CreateOrderUseCase).execute({
      clientId: client.id!,
      technicianId: actor.userId,
      equipmentType: demo.equipmentType,
      brand: demo.brand,
      model: demo.model,
      serialNumber: demo.serialNumber,
      aestheticCondition: demo.aestheticCondition,
      reportedFailure: demo.reportedFailure,
    });
    if (demo.status === S.RECEIVED) return;

    const changeStatus = (status: S, notes: string) =>
      get(ChangeOrderStatusUseCase).execute(id, actor, status, notes);

    await changeStatus(S.DIAGNOSING, 'Empieza la revisión');
    if (demo.diagnosis) {
      await get(EditOrderUseCase).execute(
        id,
        actor,
        { technicalDiagnosis: demo.diagnosis, laborCost: demo.laborCost },
        'Diagnóstico terminado',
      );
    }
    for (const { sku, quantity } of demo.parts ?? []) {
      const partId = (await findItem(sku))!.id!;
      await get(AddPartToOrderUseCase).execute({
        orderId: id,
        partId,
        quantity,
        actor,
      });
    }
    for (const status of NEXT_STATUSES[demo.status] ?? []) {
      await changeStatus(status, NOTES[status]!);
    }
    if (demo.status === S.DELIVERED) {
      await get(DeliverOrderUseCase).execute(id, actor);
    }
    if (demo.status === S.CANCELLED) {
      await get(CancelOrderUseCase).execute(
        id,
        actor,
        'El cliente rechazó el presupuesto',
      );
    }
  };

  for (const demo of ORDERS) {
    const { serialNumber } = demo;
    const { total } = await orders.search(
      { serialNumber },
      { page: 1, limit: 1, direction: 'asc' },
    );
    if (total > 0) continue;
    // Cada orden se carga completa o no se carga.
    await get(UnitOfWork).run(() => createOrder(demo));
    created.orders++;
  }
  return created;
}
