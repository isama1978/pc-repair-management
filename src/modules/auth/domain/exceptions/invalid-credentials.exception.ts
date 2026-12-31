import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class InvalidCredentialsException extends DomainException {
  constructor() {
    super('INVALID_CREDENTIALS', 401);
  }
}
