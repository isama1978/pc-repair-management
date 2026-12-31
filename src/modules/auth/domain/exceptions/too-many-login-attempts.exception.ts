import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class TooManyLoginAttemptsException extends DomainException {
  constructor(minutes: number) {
    super('TOO_MANY_LOGIN_ATTEMPTS', 429, { minutes });
  }
}
