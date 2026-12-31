import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class ClientNotFoundException extends DomainException {
  constructor() {
    super('CLIENT_NOT_FOUND', 404);
  }
}
