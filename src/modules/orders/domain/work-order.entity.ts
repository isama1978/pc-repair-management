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
  /** Número de orden legible. Lo asigna la base. */
  folio?: number;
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
  technicianName?: string;
  createdAt?: Date;
  updatedAt?: Date;
  /** Fecha de entrega prevista. */
  deliveryDate?: Date;
  /** Fecha en que el cliente retiró el equipo. */
  deliveredAt?: Date;
  cancellationReason?: string;
  technicalDiagnosis?: string;
}

/** Datos que define el dominio o la base, nunca quien llama. */
type ManagedProps =
  | 'id'
  | 'folio'
  | 'status'
  | 'totalAmount'
  | 'deliveredAt'
  | 'cancellationReason';

/** Datos para abrir una orden. El estado y el total los define el dominio. */
export type NewWorkOrderProps = Omit<WorkOrderProps, ManagedProps>;

const ensureValidLaborCost = (laborCost?: number | null) => {
  if (laborCost != null && laborCost < 0) {
    throw new InvalidDomainValueException('LABOR_COST_CANNOT_BE_NEGATIVE');
  }
};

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

  /** Abre una orden nueva. El constructor se usa para las que ya existen. */
  static create(props: NewWorkOrderProps): WorkOrder {
    ensureValidLaborCost(props.laborCost);
    const order = new WorkOrder({ ...props, laborCost: props.laborCost ?? 0 });
    order.recalculateTotal(0);
    return order;
  }

  /** Total = mano de obra + repuestos. Es la única forma de modificarlo. */
  public recalculateTotal(partsTotal: number): void {
    const total = Number(this.laborCost || 0) + partsTotal;
    // Redondeo a centavos: 0.1 + 0.2 no da 0.3 en JavaScript.
    this.props.totalAmount = Math.round(total * 100) / 100;
  }

  /**
   * Actualización de datos técnicos.
   * Bloquea la edición si la orden ya fue entregada o cancelada.
   */
  public updateTechnicalData(
    data: Partial<Omit<WorkOrderProps, ManagedProps | 'clientId'>>,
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

    ensureValidLaborCost(data.laborCost);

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
  public cancel(reason: string): void {
    if (!reason?.trim()) {
      throw new InvalidDomainValueException('CANCELLATION_REASON_REQUIRED');
    }
    this.transitionTo(WorkOrderStatus.CANCELLED);
    this.props.cancellationReason = reason.trim();
    this.recalculateTotal(0);
  }

  public deliver(): void {
    this.transitionTo(WorkOrderStatus.DELIVERED);
    this.props.deliveredAt = new Date();
  }

  public ensureCanChangeParts(): void {
    if (!STATUSES_ACCEPTING_PARTS.includes(this.status)) {
      throw new InvalidOrderOperationException(
        'CANNOT_CHANGE_PARTS_IN_STATUS',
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
  get folio() {
    return this.props.folio;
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
  get technicianName() {
    return this.props.technicianName;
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
  get deliveredAt() {
    return this.props.deliveredAt;
  }
  get cancellationReason() {
    return this.props.cancellationReason;
  }
  get technicalDiagnosis() {
    return this.props.technicalDiagnosis;
  }
}
