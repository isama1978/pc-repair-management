import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class SkuAlreadyExistsException extends DomainException {
  constructor(sku: string) {
    super('SKU_ALREADY_EXISTS', 409, { sku });
  }
}
