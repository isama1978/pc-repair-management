import { InvalidDomainValueException } from './exceptions/InvalidDomainValueException';

/** Las cantidades de repuestos son siempre unidades enteras y positivas. */
export function ensureValidQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new InvalidDomainValueException('QUANTITY_MUST_BE_GREATER_THAN_ZERO');
  }
}
