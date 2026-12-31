import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class ItemInactiveException extends DomainException {
  constructor(sku: string) {
    super('ITEM_INACTIVE', 400, { sku });
  }
}
