import { WorkOrder, WorkOrderStatus } from './work-order.entity';

const orderIn = (status: WorkOrderStatus) =>
  new WorkOrder({
    clientId: 'c1',
    equipmentType: 'PC',
    brand: 'Dell',
    model: 'XPS',
    reportedFailure: 'No enciende',
    status,
  });

describe('Cierre de una orden', () => {
  it('al entregarla guarda la fecha real sin tocar la prevista', () => {
    const expected = new Date('2030-01-01');
    const order = orderIn(WorkOrderStatus.READY);
    order.updateTechnicalData({ deliveryDate: expected });

    const before = Date.now();
    order.deliver();

    expect(order.deliveredAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(order.deliveryDate).toEqual(expected);
  });

  it('una entrega rechazada no deja fecha', () => {
    const order = orderIn(WorkOrderStatus.REPAIRING);

    expect(() => order.deliver()).toThrow('INVALID_STATUS_TRANSITION');
    expect(order.deliveredAt).toBeUndefined();
  });

  it('al cancelarla guarda el motivo', () => {
    const order = orderIn(WorkOrderStatus.BUDGETED);
    order.cancel('  Presupuesto rechazado ');
    expect(order.cancellationReason).toBe('Presupuesto rechazado');
  });

  it.each(['', '   '])('no se cancela con el motivo %p', (reason) => {
    const order = orderIn(WorkOrderStatus.BUDGETED);

    expect(() => order.cancel(reason)).toThrow('CANCELLATION_REASON_REQUIRED');
    expect(order.status).toBe(WorkOrderStatus.BUDGETED);
  });
});
