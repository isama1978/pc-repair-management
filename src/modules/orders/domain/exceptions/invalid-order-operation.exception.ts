import { DomainException } from '../../../../shared/domain/exceptions/domain.exception';

/** El estado actual de la orden no permite la operación. */
export class InvalidOrderOperationException extends DomainException {
  constructor(code: string, args?: Record<string, string>) {
    super(code, 'INVALID', args);
  }
}
