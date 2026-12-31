import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class OrderNotFoundException extends DomainException {
  constructor() {
    super('ORDER_NOT_FOUND', 404);
  }
}
