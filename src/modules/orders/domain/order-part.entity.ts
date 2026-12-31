// src/modules/orders/domain/order-part.entity.ts

import { ensureValidQuantity } from '../../../shared/domain/quantity';

export interface OrderPartProps {
  id?: string;
  orderId: string;
  partId: string;
  quantity: number;
  priceAtSnapshot: number; // El precio que tenía el repuesto al momento del uso
  partName?: string; // Opcional: para mostrar en el historial sin hacer un JOIN extra
}

export class OrderPart {
  constructor(private readonly props: OrderPartProps) {
    ensureValidQuantity(props.quantity);
  }

  get id() {
    return this.props.id;
  }
  get orderId() {
    return this.props.orderId;
  }
  get partId() {
    return this.props.partId;
  }
  get quantity() {
    return this.props.quantity;
  }
  get priceAtSnapshot() {
    return this.props.priceAtSnapshot;
  }
  get subtotal() {
    return (
      Math.round(this.props.quantity * this.props.priceAtSnapshot * 100) / 100
    );
  }
  get partName() {
    return this.props.partName;
  }
}
