/* WORK ORDER DOMAIN ENTITY
   This class represents the core business logic for a Repair Order.
   Aligned with DomainExceptions and i18n keys.
*/

import { InvalidDomainValueException } from '../../common/domain/exceptions/InvalidDomainValueException';
import { Actor } from '../../common/domain/actor';
import { UserRole } from '../../auth/domain/user.entity';
import { OrderNotAssignedException } from './exceptions/order-not-assigned.exception';
import {
  STATUS_TRANSITIONS,
  STATUSES_ACCEPTING_PARTS,
  WorkOrderStatus,
} from './work-order-status';
import { InvalidOrderOperationException } from './exceptions/invalid-order-status-transition.exception';

export { WorkOrderStatus };

export interface WorkOrderProps {
  id?: string;
  clientId: string;
  clientName?: string;
  equipmentType: string;
  brand: string;
  model: string;
  reportedFailure: string;
  serialNumber?: string;
  aestheticCondition?: string;
  status?: WorkOrderStatus;
  laborCost?: number;
  totalAmount?: number;
  technicianId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deliveryDate?: Date;
  technicalDiagnosis?: string;
}

export class WorkOrder {
  private props: WorkOrderProps;

  constructor(props: WorkOrderProps) {
    // 🛡️ Validaciones de inicialización usando llaves de i18n
    if (!props.clientId) {
      throw new InvalidDomainValueException('CLIENT_ID_REQUIRED');
    }
    if (!props.brand || props.brand.trim() === '') {
      throw new InvalidDomainValueException('EQUIPMENT_BRAND_REQUIRED');
    }
    if (!props.equipmentType || props.equipmentType.trim() === '') {
      throw new InvalidDomainValueException('EQUIPMENT_TYPE_REQUIRED');
    }

    this.props = {
      ...props,
      status: props.status || WorkOrderStatus.RECEIVED,
    };
  }

  /**
   * Actualización de datos técnicos.
   * Bloquea la edición si la orden ya fue entregada o cancelada.
   */
  public updateTechnicalData(
    data: Partial<Omit<WorkOrderProps, 'id' | 'clientId' | 'status'>>,
  ): void {
    if (this.props.status === WorkOrderStatus.DELIVERED) {
      // Usamos la clave específica del JSON
      throw new InvalidOrderOperationException(
        'CANNOT_UPDATE_DELIVERED_ORDER',
        this.props.status,
      );
    }
    if (this.props.status === WorkOrderStatus.CANCELLED) {
      throw new InvalidOrderOperationException(
        'CANNOT_UPDATE_CANCELLED_ORDER',
        this.props.status,
      );
    }

    const cleanData = Object.entries(data).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        if (key === 'deliveryDate' && typeof value === 'string') {
          acc[key] = new Date(value);
        } else {
          acc[key] = value;
        }
      }
      return acc;
    }, {} as any);

    this.props = {
      ...this.props,
      ...cleanData,
    };
  }

  /**
   * Cambio de estado general. Cancelar y entregar tienen su propia operación,
   * porque hacen algo más que cambiar el estado.
   */
  public changeStatus(newStatus: WorkOrderStatus): void {
    if (newStatus === WorkOrderStatus.CANCELLED) {
      throw new InvalidOrderOperationException(
        'USE_CANCEL_OPERATION',
        this.status,
      );
    }
    if (newStatus === WorkOrderStatus.DELIVERED) {
      throw new InvalidOrderOperationException(
        'USE_DELIVER_OPERATION',
        this.status,
      );
    }
    this.transitionTo(newStatus);
  }

  /** Cancela la orden. Solo queda por cobrar la mano de obra. */
  public cancel(): void {
    this.transitionTo(WorkOrderStatus.CANCELLED);
    this.props.totalAmount = Number(this.laborCost || 0);
  }

  public deliver(): void {
    this.transitionTo(WorkOrderStatus.DELIVERED);
  }

  public ensureCanAddParts(): void {
    if (!STATUSES_ACCEPTING_PARTS.includes(this.status)) {
      throw new InvalidOrderOperationException(
        'CANNOT_ADD_PARTS_IN_STATUS',
        this.status,
        { status: this.status },
      );
    }
  }

  /** Un técnico solo modifica sus órdenes; un administrador, cualquiera. */
  public ensureCanBeModifiedBy(actor: Actor): void {
    const isAssigned =
      !!this.technicianId && this.technicianId === actor.userId;
    if (actor.role !== UserRole.ADMIN && !isAssigned) {
      throw new OrderNotAssignedException();
    }
  }

  private transitionTo(newStatus: WorkOrderStatus): void {
    if (!STATUS_TRANSITIONS[this.status].includes(newStatus)) {
      throw new InvalidOrderOperationException(
        'INVALID_STATUS_TRANSITION',
        this.status,
        { from: this.status, to: newStatus },
      );
    }
    this.props.status = newStatus;
  }

  // Getters (Mantener igual...)
  get id() {
    return this.props.id;
  }
  get status() {
    return this.props.status || WorkOrderStatus.RECEIVED;
  }
  get clientId() {
    return this.props.clientId;
  }
  get clientName() {
    return this.props.clientName;
  }
  get equipmentType() {
    return this.props.equipmentType;
  }
  get brand() {
    return this.props.brand;
  }
  get model() {
    return this.props.model;
  }
  get reportedFailure() {
    return this.props.reportedFailure;
  }
  get serialNumber() {
    return this.props.serialNumber;
  }
  get aestheticCondition() {
    return this.props.aestheticCondition;
  }
  get laborCost() {
    return this.props.laborCost;
  }
  get totalAmount() {
    return this.props.totalAmount;
  }
  get technicianId() {
    return this.props.technicianId;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  get deliveryDate() {
    return this.props.deliveryDate;
  }
  get technicalDiagnosis() {
    return this.props.technicalDiagnosis;
  }
}
