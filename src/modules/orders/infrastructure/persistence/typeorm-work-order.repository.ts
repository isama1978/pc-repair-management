/* TYPEORM REPOSITORY ADAPTER
   Implements the WorkOrderRepository interface using TypeORM.
   It translates Domain Entities to ORM Entities and vice versa.
*/

import { Injectable } from '@nestjs/common';
import { And, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { ClientNotFoundException } from '../../../clients/domain/exceptions/client-not-found.exception';
import { isForeignKeyViolation } from '../../../common/infrastructure/postgres-errors';
import { TypeOrmUnitOfWork } from '../../../common/infrastructure/typeorm-unit-of-work';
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
import { InvalidDomainValueException } from '../../../common/domain/exceptions/InvalidDomainValueException';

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
      serialNumber: order.serialNumber, // <--- Faltaba
      aestheticCondition: order.aestheticCondition, // <--- Faltaba
      reportedFailure: order.reportedFailure,
      technicalDiagnosis: order.technicalDiagnosis, // <--- Faltaba
      laborCost: order.laborCost,
      totalAmount: order.totalAmount,
      technicianId: order.technicianId,
      status: order.status,
      deliveryDate: order.deliveryDate, // <--- Faltaba
      // createdAt no hace falta pasarlo si usas @CreateDateColumn, Postgres lo pone solo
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
    const updateData: any = {};
    if (order.status !== undefined) updateData.status = order.status;
    if (order.laborCost !== undefined) updateData.laborCost = order.laborCost;
    if (order.totalAmount !== undefined)
      updateData.totalAmount = order.totalAmount;
    if (order.technicianId !== undefined)
      updateData.technicianId = order.technicianId;
    if (order.deliveryDate !== undefined)
      updateData.deliveryDate = order.deliveryDate;
    if (order.deliveredAt !== undefined)
      updateData.deliveredAt = order.deliveredAt;
    if (order.cancellationReason !== undefined)
      updateData.cancellationReason = order.cancellationReason;
    if (order.technicalDiagnosis !== undefined)
      updateData.technicalDiagnosis = order.technicalDiagnosis;
    if (order.serialNumber !== undefined)
      updateData.serialNumber = order.serialNumber; // <--- Añadido
    if (order.aestheticCondition !== undefined)
      updateData.aestheticCondition = order.aestheticCondition; // <--- Añadido
    if (order.reportedFailure !== undefined)
      updateData.reportedFailure = order.reportedFailure;
    if (order.serialNumber !== undefined)
      updateData.serialNumber = order.serialNumber; // <--- Añadido
    if (order.aestheticCondition !== undefined)
      updateData.aestheticCondition = order.aestheticCondition;
    await this.typeOrmRepository.update(order.id, updateData);
  }

  async saveHistory(history: OrderHistory): Promise<void> {
    // Ahora TypeScript reconocerá 'orderId' porque está en la clase de arriba
    const historyEntity = this.typeOrmHistoryRepository.create({
      orderId: history.orderId,
      userId: history.userId,
      previousStatus: history.previousStatus,
      newStatus: history.newStatus,
      notes: history.notes, // O history.notes si lo agregaste al dominio
      serialNumber: history.serialNumber, // <--- Añadido
      aestheticCondition: history.aestheticCondition, // <--- Añadido
      reportedFailure: history.reportedFailure,
      laborCost: history.laborCost, // <--- Añadido
      totalAmount: history.totalAmount, // <--- Añadido
      technicalDiagnosis: history.technicalDiagnosis, // <--- Añadido
      changedAt: history.createdAt, // Sincronizamos el nombre del dominio con el del ORM
    });
    await this.typeOrmHistoryRepository.save(historyEntity);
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
          serialNumber: orm.serialNumber ?? undefined, // <--- Añadido
          aestheticCondition: orm.aestheticCondition ?? undefined, // <--- Añadido
          reportedFailure: orm.reportedFailure ?? undefined, // <--- Añadido
          laborCost: orm.laborCost ?? undefined, // <--- Añadido
          totalAmount: orm.totalAmount ?? undefined, // <--- Añadido
          technicalDiagnosis: orm.technicalDiagnosis ?? undefined, // <--- Añadido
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
