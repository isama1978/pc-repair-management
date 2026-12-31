import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class InventoryItemNotFoundException extends DomainException {
  constructor() {
    super('ITEM_NOT_FOUND', 'NOT_FOUND');
  }
}
