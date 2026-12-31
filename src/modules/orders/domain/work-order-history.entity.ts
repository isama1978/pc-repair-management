import { WorkOrder } from './work-order.entity';

export interface OrderHistoryProps {
  id?: string;
  orderId: string;
  userId: string;
  previousStatus?: string;
  newStatus: string;
  notes: string;
  serialNumber?: string | null;
  aestheticCondition?: string | null;
  reportedFailure?: string;
  laborCost?: number;
  totalAmount?: number;
  technicalDiagnosis?: string | null;
  createdAt?: Date;
}

export class OrderHistory {
  constructor(private readonly props: OrderHistoryProps) {}

  /** Registra el estado actual de la orden junto con una copia de sus datos. */
  static fromOrder(
    orderId: string,
    order: WorkOrder,
    change: { userId: string; previousStatus?: string; notes: string },
  ): OrderHistory {
    return new OrderHistory({
      ...change,
      orderId,
      newStatus: order.status,
      serialNumber: order.serialNumber,
      aestheticCondition: order.aestheticCondition,
      reportedFailure: order.reportedFailure,
      laborCost: order.laborCost,
      totalAmount: order.totalAmount,
      technicalDiagnosis: order.technicalDiagnosis,
    });
  }

  get id() {
    return this.props.id;
  }
  get orderId() {
    return this.props.orderId;
  }
  get userId() {
    return this.props.userId;
  }
  get previousStatus() {
    return this.props.previousStatus;
  }
  get newStatus() {
    return this.props.newStatus;
  }
  get notes() {
    return this.props.notes;
  }
  get serialNumber() {
    return this.props.serialNumber;
  }
  get aestheticCondition() {
    return this.props.aestheticCondition;
  }
  get reportedFailure() {
    return this.props.reportedFailure;
  }
  get laborCost() {
    return this.props.laborCost;
  }
  get totalAmount() {
    return this.props.totalAmount;
  }
  get technicalDiagnosis() {
    return this.props.technicalDiagnosis;
  }
  get createdAt() {
    return this.props.createdAt;
  }
}
