import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class UserNotFoundException extends DomainException {
  constructor() {
    super('USER_NOT_FOUND', 404);
  }
}
