import { PartialType } from '@nestjs/mapped-types';
import { CreateClientDto } from './create-client.dto';

/** Solo se envían los campos que cambian. */
export class UpdateClientDto extends PartialType(CreateClientDto) {}
