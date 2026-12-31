import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class ClientNotFoundException extends DomainException {
  constructor() {
    super('CLIENT_NOT_FOUND', 'NOT_FOUND');
  }
}
