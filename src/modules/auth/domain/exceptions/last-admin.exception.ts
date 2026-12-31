import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class LastAdminException extends DomainException {
  constructor() {
    super('LAST_ADMIN_REQUIRED', 400);
  }
}
