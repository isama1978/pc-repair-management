/* TYPEORM REPOSITORY ADAPTER
   Implements the WorkOrderRepository interface using TypeORM.
   It translates Domain Entities to ORM Entities and vice versa.
*/

import { Injectable } from '@nestjs/common';
import { And, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { ClientNotFoundException } from '../../../clients/domain/exceptions/client-not-found.exception';
import { isForeignKeyViolation } from '../../../../shared/infrastructure/persistence/postgres-errors';
import { TypeOrmUnitOfWork } from '../../../../shared/infrastructure/persistence/typeorm-unit-of-work';
import {
  OrderFilters,
  OrderPage,
  OrderPageRequest,
  WorkOrderRepository,
} from '../../domain/work-order.repository';
import { WorkOrder, WorkOrderStatus } from '../../domain/work-order.entity';
import { WorkOrderOrmEntity } from './work-order.orm-entity';
import { WorkOrderHistoryOrmEntity } from './work-order-history.orm-entity';
import { OrderHistory } from '../../domain/work-order-history.entity';
import { InvalidDomainValueException } from '../../../../shared/domain/exceptions/invalid-domain-value.exception';

const RELATIONS = ['client', 'technician'];

@Injectable()
export class TypeOrmWorkOrderRepository extends WorkOrderRepository {
  constructor(private readonly unitOfWork: TypeOrmUnitOfWork) {
    super();
  }

  private get typeOrmRepository() {
    return this.unitOfWork.manager.getRepository(WorkOrderOrmEntity);
  }

  private get typeOrmHistoryRepository() {
    return this.unitOfWork.manager.getRepository(WorkOrderHistoryOrmEntity);
  }

  async search(
    filters: OrderFilters,
    page: OrderPageRequest,
  ): Promise<OrderPage> {
    const { status, technicianId, clientDni, serialNumber } = filters;
    const [orms, total] = await this.typeOrmRepository.findAndCount({
      // TypeORM ignora las condiciones con valor undefined.
      where: {
        status,
        technicianId,
        serialNumber,
        client: { dni: clientDni },
        createdAt: this.dateRange(filters.createdFrom, filters.createdTo),
      },
      relations: RELATIONS,
      order: { folio: page.direction },
      skip: (page.page - 1) * page.limit,
      take: page.limit,
    });
    return { orders: orms.map((orm) => this.toDomain(orm)), total };
  }

  async findById(id: string): Promise<WorkOrder | null> {
    const orm = await this.typeOrmRepository.findOne({
      where: { id },
      relations: RELATIONS,
    });
    return orm ? this.toDomain(orm) : null;
  }

  // Sin relaciones: PostgreSQL no puede bloquear las filas de un LEFT JOIN.
  async findByIdForUpdate(id: string): Promise<WorkOrder | null> {
    const orm = await this.typeOrmRepository.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    return orm ? this.toDomain(orm) : null;
  }

  private dateRange(from?: Date, to?: Date) {
    const limits = [
      ...(from ? [MoreThanOrEqual(from)] : []),
      ...(to ? [LessThanOrEqual(to)] : []),
    ];
    return limits.length ? And(...limits) : undefined;
  }

  async save(order: WorkOrder): Promise<string> {
    // Map Domain -> ORM
    const ormEntity = this.typeOrmRepository.create({
      id: order.id, // Si viene un ID, TypeORM hará un UPDATE; si no, un INSERT
      clientId: order.clientId,
      equipmentType: order.equipmentType,
      brand: order.brand,
      model: order.model,
      serialNumber: order.serialNumber,
      aestheticCondition: order.aestheticCondition,
      reportedFailure: order.reportedFailure,
      technicalDiagnosis: order.technicalDiagnosis,
      laborCost: order.laborCost,
      totalAmount: order.totalAmount,
      technicianId: order.technicianId,
      status: order.status,
      deliveryDate: order.deliveryDate,
    });

    try {
      return (await this.typeOrmRepository.save(ormEntity)).id;
    } catch (error) {
      if (isForeignKeyViolation(error, 'client_id')) {
        throw new ClientNotFoundException();
      }
      throw error;
    }
  }

  async update(order: WorkOrder): Promise<void> {
    if (!order.id) {
      throw new InvalidDomainValueException('ORDER_ID_REQUIRED_FOR_UPDATE');
    }
    // TypeORM no modifica las columnas con valor undefined; null las borra.
    await this.typeOrmRepository.update(order.id, {
      status: order.status,
      equipmentType: order.equipmentType,
      brand: order.brand,
      model: order.model,
      serialNumber: order.serialNumber,
      aestheticCondition: order.aestheticCondition,
      technicalDiagnosis: order.technicalDiagnosis,
      laborCost: order.laborCost,
      totalAmount: order.totalAmount,
      deliveryDate: order.deliveryDate,
      deliveredAt: order.deliveredAt,
      cancellationReason: order.cancellationReason,
    });
  }

  async saveHistory(history: OrderHistory): Promise<void> {
    await this.typeOrmHistoryRepository.insert({
      orderId: history.orderId,
      userId: history.userId,
      previousStatus: history.previousStatus,
      newStatus: history.newStatus,
      notes: history.notes,
      serialNumber: history.serialNumber,
      aestheticCondition: history.aestheticCondition,
      reportedFailure: history.reportedFailure,
      laborCost: history.laborCost,
      totalAmount: history.totalAmount,
      technicalDiagnosis: history.technicalDiagnosis,
      // La hora de la inserción y no la de la transacción: si un proceso hace
      // varios cambios juntos, el historial conserva su orden.
      changedAt: () => 'clock_timestamp()',
    });
  }

  async findHistoryByOrderId(orderId: string): Promise<OrderHistory[]> {
    const ormEntities = await this.typeOrmHistoryRepository.find({
      where: { orderId: orderId },
      order: { changedAt: 'DESC' }, // Ver lo más reciente primero
    });

    return ormEntities.map(
      (orm) =>
        new OrderHistory({
          id: orm.id,
          orderId: orm.orderId,
          userId: orm.userId,
          previousStatus: orm.previousStatus ?? undefined,
          newStatus: orm.newStatus,
          notes: orm.notes,
          serialNumber: orm.serialNumber ?? undefined,
          aestheticCondition: orm.aestheticCondition ?? undefined,
          reportedFailure: orm.reportedFailure ?? undefined,
          laborCost: orm.laborCost ?? undefined,
          totalAmount: orm.totalAmount ?? undefined,
          technicalDiagnosis: orm.technicalDiagnosis ?? undefined,
          createdAt: orm.changedAt, // Sincronizamos el nombre del dominio con el del ORM
        }),
    );
  }

  private toDomain(orm: WorkOrderOrmEntity): WorkOrder {
    return new WorkOrder({
      id: orm.id,
      folio: orm.folio,
      clientId: orm.clientId,
      clientName: orm.client?.fullname,
      technicianId: orm.technicianId,
      technicianName: orm.technician?.fullName,
      equipmentType: orm.equipmentType,
      brand: orm.brand,
      model: orm.model,
      serialNumber: orm.serialNumber,
      aestheticCondition: orm.aestheticCondition,
      reportedFailure: orm.reportedFailure,
      technicalDiagnosis: orm.technicalDiagnosis,
      status: orm.status as WorkOrderStatus,
      laborCost: orm.laborCost,
      totalAmount: orm.totalAmount,
      createdAt: orm.createdAt,
      updatedAt: orm.updatedAt,
      deliveryDate: orm.deliveryDate,
      deliveredAt: orm.deliveredAt ?? undefined,
      cancellationReason: orm.cancellationReason ?? undefined,
    });
  }
}
