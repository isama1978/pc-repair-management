import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class ItemInactiveException extends DomainException {
  constructor(sku: string) {
    super('ITEM_INACTIVE', 'INVALID', { sku });
  }
}
