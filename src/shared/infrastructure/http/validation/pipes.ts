import { ParseUUIDPipe } from '@nestjs/common';
import { InvalidDomainValueException } from '../../../domain/exceptions/invalid-domain-value.exception';

export const ParseIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new InvalidDomainValueException('INVALID_ID'),
});
