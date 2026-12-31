import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateInventoryItemDto } from './create-inventory-item.dto';

/** El stock no se edita: cambia con ingresos, egresos y órdenes. */
export class UpdateInventoryItemDto extends PartialType(
  OmitType(CreateInventoryItemDto, ['stock']),
) {}
