import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class TooManyLoginAttemptsException extends DomainException {
  constructor(minutes: number) {
    super('TOO_MANY_LOGIN_ATTEMPTS', 'TOO_MANY_REQUESTS', { minutes });
  }
}
