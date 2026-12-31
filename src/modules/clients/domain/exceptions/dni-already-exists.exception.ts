import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

export class DniAlreadyExistsException extends DomainException {
  constructor(dni: string) {
    super('DNI_ALREADY_EXISTS', 'CONFLICT', { dni });
  }
}
