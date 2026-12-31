import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class EmailAlreadyExistsException extends DomainException {
  constructor(email: string) {
    super('EMAIL_ALREADY_EXISTS', 409, { email });
  }
}
