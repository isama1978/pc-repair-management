import { PartialType } from '@nestjs/swagger';
import { CreateClientDto } from './create-client.dto';

/** Solo se envían los campos que cambian. */
export class UpdateClientDto extends PartialType(CreateClientDto) {}
