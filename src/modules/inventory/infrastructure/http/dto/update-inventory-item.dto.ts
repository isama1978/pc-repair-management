import { PartialType } from '@nestjs/mapped-types';
import { CreateInventoryItemDto } from './create-inventory-item.dto';

/** Mismas reglas que al crear, con todos los campos opcionales. */
export class UpdateInventoryItemDto extends PartialType(
  CreateInventoryItemDto,
) {}
