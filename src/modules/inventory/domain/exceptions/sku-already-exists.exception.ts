import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class SkuAlreadyExistsException extends DomainException {
  constructor(sku: string) {
    super('SKU_ALREADY_EXISTS', 'CONFLICT', { sku });
  }
}
