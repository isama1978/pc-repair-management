import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class LastAdminException extends DomainException {
  constructor() {
    super('LAST_ADMIN_REQUIRED', 'INVALID');
  }
}
