import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto';

/** Solo se envían los campos que cambian. */
export class UpdateUserDto extends PartialType(CreateUserDto, {
  // Un campo puede faltar, pero no ser null.
  skipNullProperties: false,
}) {}
