import { DomainException } from '../../../common/domain/exceptions/domain-exception';

export class DniAlreadyExistsException extends DomainException {
  constructor(dni: string) {
    super('DNI_ALREADY_EXISTS', 409, { dni });
  }
}
