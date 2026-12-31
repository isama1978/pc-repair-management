import { ParseEnumPipe, ParseUUIDPipe } from '@nestjs/common';
import { InvalidDomainValueException } from '../../modules/common/domain/exceptions/InvalidDomainValueException';

export const ParseIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new InvalidDomainValueException('INVALID_ID'),
});

export const parseStatusPipe = <T extends object>(statuses: T) =>
  new ParseEnumPipe(statuses, {
    exceptionFactory: () => new InvalidDomainValueException('INVALID_STATUS'),
  });
