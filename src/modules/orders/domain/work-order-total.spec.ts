import { WorkOrder } from './work-order.entity';

const open = (laborCost?: number) =>
  WorkOrder.create({
    clientId: 'c1',
    equipmentType: 'PC',
    brand: 'Dell',
    model: 'XPS',
    reportedFailure: 'No enciende',
    laborCost,
  });

describe('Total de la orden', () => {
  it.each([
    [undefined, 0],
    [0, 0],
    [100.5, 100.5],
  ])('al abrirla con mano de obra %s, el total es %s', (labor, total) => {
    expect(open(labor).totalAmount).toBe(total);
  });

  it('suma mano de obra y repuestos, redondeando a centavos', () => {
    const order = open(0.1);
    order.recalculateTotal(0.2);
    expect(order.totalAmount).toBe(0.3);
  });

  it('rechaza una mano de obra negativa al abrir y al editar', () => {
    expect(() => open(-1)).toThrow('LABOR_COST_CANNOT_BE_NEGATIVE');
    const order = open(10);
    expect(() => order.updateTechnicalData({ laborCost: -1 })).toThrow(
      'LABOR_COST_CANNOT_BE_NEGATIVE',
    );
    expect(order.laborCost).toBe(10);
  });
});
