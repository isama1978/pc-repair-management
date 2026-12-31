import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class UserNotFoundException extends DomainException {
  constructor() {
    super('USER_NOT_FOUND', 'NOT_FOUND');
  }
}
