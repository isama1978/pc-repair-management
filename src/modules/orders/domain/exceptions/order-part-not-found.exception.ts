import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class OrderPartNotFoundException extends DomainException {
  constructor() {
    super('ORDER_PART_NOT_FOUND', 404);
  }
}
