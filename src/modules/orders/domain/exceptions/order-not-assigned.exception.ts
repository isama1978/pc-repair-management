import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class OrderNotAssignedException extends DomainException {
  constructor() {
    super('ORDER_NOT_ASSIGNED_TO_USER', 403);
  }
}
