import { DomainException } from '../../../common/domain/exceptions/domain-exception';

// En InvalidOrderOperationException.ts
export class InvalidOrderOperationException extends DomainException {
  constructor(
    messageKey: string,
    public readonly currentStatus: string,
    args?: Record<string, string>,
  ) {
    super(messageKey, 400, args); // Pasamos la clave directamente
  }
}
