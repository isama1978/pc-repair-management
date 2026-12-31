import { InvalidDomainValueException } from '../../../shared/domain/exceptions/invalid-domain-value.exception';

export const MIN_PASSWORD_LENGTH = 6;
// bcrypt ignora lo que pasa de 72 bytes: dos contraseñas distintas serían iguales.
const MAX_PASSWORD_BYTES = 72;

export function ensureValidPassword(password: string): void {
  if ((password ?? '').length < MIN_PASSWORD_LENGTH) {
    throw new InvalidDomainValueException('PASSWORD_TOO_SHORT');
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new InvalidDomainValueException('PASSWORD_TOO_LONG');
  }
}
