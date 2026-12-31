/* WORK ORDER UNIT TESTS
  Ensures business rules are enforced at the domain level.
*/

import { WorkOrder, WorkOrderStatus } from './work-order.entity';

describe('WorkOrder Entity', () => {
  it('should create a valid work order with default status RECEIVED', () => {
    const order = new WorkOrder({
      clientId: '123e4567-e89b-12d3-a456-426614174000', // <--- Añadido
      equipmentType: 'Laptop',
      brand: 'Dell',
      model: 'Latitude',
      reportedFailure: 'Not turning on',
    });

    expect(order.brand).toBe('Dell');
    expect(order.status).toBe(WorkOrderStatus.RECEIVED);
  });

  it('should throw an error if brand is missing', () => {
    expect(() => {
      new WorkOrder({
        clientId: '123e4567-e89b-12d3-a456-426614174000', // <--- Añadido
        equipmentType: 'Laptop',
        brand: '', // Empty brand
        model: 'Latitude',
        reportedFailure: 'Broken screen',
      });
    }).toThrow('EQUIPMENT_BRAND_REQUIRED');
  });

  const open = () =>
    WorkOrder.create({
      clientId: 'c1',
      equipmentType: 'PC',
      brand: 'Dell',
      serialNumber: 'S1',
      reportedFailure: 'No enciende',
    });

  it.each(['', '  '])('no se abre con la falla %p', (reportedFailure) => {
    expect(() =>
      WorkOrder.create({
        clientId: 'c1',
        equipmentType: 'PC',
        brand: 'Dell',
        reportedFailure,
      }),
    ).toThrow('REPORTED_FAILURE_REQUIRED');
  });

  it('al editar, lo ausente no cambia y null borra', () => {
    const order = open();
    order.updateDetails({
      brand: 'HP',
      model: undefined,
      serialNumber: null,
      technicalDiagnosis: 'Fuente quemada',
    });

    expect(order).toMatchObject({
      equipmentType: 'PC',
      brand: 'HP',
      serialNumber: null,
      technicalDiagnosis: 'Fuente quemada',
      status: WorkOrderStatus.RECEIVED,
    });
  });

  it('una edición inválida no cambia nada', () => {
    const order = open();
    expect(() =>
      order.updateDetails({ technicalDiagnosis: 'x', brand: ' ' }),
    ).toThrow('EQUIPMENT_BRAND_REQUIRED');
    expect(order.technicalDiagnosis).toBeUndefined();
  });
});
