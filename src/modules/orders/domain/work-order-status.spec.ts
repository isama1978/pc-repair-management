import { UserRole } from '../../auth/domain/user.entity';
import { WorkOrderStatus as S } from './work-order-status';
import { WorkOrder } from './work-order.entity';

const all = Object.values(S);

// Se escribe aparte de la implementación, para que un cambio accidental falle.
const expected: Record<S, S[]> = {
  [S.RECEIVED]: [S.DIAGNOSING, S.CANCELLED],
  [S.DIAGNOSING]: [S.BUDGETED, S.CANCELLED],
  [S.BUDGETED]: [S.REPAIRING, S.WAITING_PARTS, S.DIAGNOSING, S.CANCELLED],
  [S.WAITING_PARTS]: [S.REPAIRING, S.CANCELLED],
  [S.REPAIRING]: [S.TESTING, S.WAITING_PARTS, S.CANCELLED],
  [S.TESTING]: [S.READY, S.REPAIRING, S.CANCELLED],
  [S.READY]: [S.DELIVERED, S.REPAIRING],
  [S.DELIVERED]: [],
  [S.CANCELLED]: [],
};

const orderIn = (status: S, technicianId?: string) =>
  new WorkOrder({
    clientId: 'c1',
    equipmentType: 'PC',
    brand: 'Dell',
    model: 'XPS',
    reportedFailure: 'No enciende',
    laborCost: 100,
    totalAmount: 250,
    status,
    technicianId,
  });

const move = (order: WorkOrder, to: S) => {
  if (to === S.CANCELLED) order.cancel('motivo');
  else if (to === S.DELIVERED) order.deliver();
  else order.changeStatus(to);
};

describe('Máquina de estados de la orden', () => {
  const pairs = all.flatMap((from) => all.map((to) => [from, to] as const));

  it.each(pairs.filter(([from, to]) => expected[from].includes(to)))(
    'permite %s -> %s',
    (from, to) => {
      const order = orderIn(from);
      move(order, to);
      expect(order.status).toBe(to);
    },
  );

  it.each(pairs.filter(([from, to]) => !expected[from].includes(to)))(
    'rechaza %s -> %s',
    (from, to) => {
      const order = orderIn(from);
      expect(() => move(order, to)).toThrow('INVALID_STATUS_TRANSITION');
      expect(order.status).toBe(from);
    },
  );

  it('no permite cancelar ni entregar con el cambio de estado general', () => {
    expect(() => orderIn(S.REPAIRING).changeStatus(S.CANCELLED)).toThrow(
      'USE_CANCEL_OPERATION',
    );
    expect(() => orderIn(S.READY).changeStatus(S.DELIVERED)).toThrow(
      'USE_DELIVER_OPERATION',
    );
  });

  it('al cancelar solo queda por cobrar la mano de obra', () => {
    const order = orderIn(S.REPAIRING);
    order.cancel('motivo');
    expect(order.totalAmount).toBe(100);
  });

  it.each([S.DELIVERED, S.CANCELLED])('no permite editar en %s', (status) => {
    expect(() =>
      orderIn(status).updateTechnicalData({ technicalDiagnosis: 'x' }),
    ).toThrow(/^CANNOT_UPDATE/);
  });

  it('acepta repuestos solo desde el diagnóstico hasta las pruebas', () => {
    const accepting = all.filter((status) => {
      try {
        orderIn(status).ensureCanChangeParts();
        return true;
      } catch {
        return false;
      }
    });

    expect(accepting).toEqual([
      S.DIAGNOSING,
      S.BUDGETED,
      S.WAITING_PARTS,
      S.REPAIRING,
      S.TESTING,
    ]);
  });
});

describe('Quién puede modificar una orden', () => {
  const tech = { userId: 't1', role: UserRole.TECH };
  const admin = { userId: 'a1', role: UserRole.ADMIN };

  it('el técnico asignado y cualquier administrador', () => {
    const order = orderIn(S.REPAIRING, 't1');
    expect(() => order.ensureCanBeModifiedBy(tech)).not.toThrow();
    expect(() => order.ensureCanBeModifiedBy(admin)).not.toThrow();
  });

  it.each(['t2', undefined])(
    'no un técnico si la orden es de %s',
    (technicianId) => {
      const order = orderIn(S.REPAIRING, technicianId);
      expect(() => order.ensureCanBeModifiedBy(tech)).toThrow(
        'ORDER_NOT_ASSIGNED_TO_USER',
      );
      expect(() => order.ensureCanBeModifiedBy(admin)).not.toThrow();
    },
  );
});
