import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class OrderNotFoundException extends DomainException {
  constructor() {
    super('ORDER_NOT_FOUND', 'NOT_FOUND');
  }
}
