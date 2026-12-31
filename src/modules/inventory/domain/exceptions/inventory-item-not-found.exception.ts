import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class InventoryItemNotFoundException extends DomainException {
  constructor() {
    super('ITEM_NOT_FOUND', 404);
  }
}
