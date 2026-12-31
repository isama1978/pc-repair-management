import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import {
  IsIsoDate,
  IsOneOf,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { PageQueryDto } from '../../../../../shared/infrastructure/http/validation/page-query.dto';
import { WorkOrderStatus } from '../../../domain/work-order-status';

/** Valor de technicianId que representa a quien hace el pedido. */
export const CURRENT_USER = 'me';

export enum SortDirection {
  ASC = 'asc',
  DESC = 'desc',
}

export class SearchOrdersDto extends PageQueryDto {
  @IsOneOf(WorkOrderStatus)
  @IsOptional()
  status?: WorkOrderStatus;

  @ValidateIf((dto: SearchOrdersDto) => dto.technicianId !== CURRENT_USER)
  @IsUUID()
  @IsOptional()
  technicianId?: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  dni?: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  serialNumber?: string;

  // Fecha de ingreso, con ambos extremos incluidos.
  @IsIsoDate()
  @IsOptional()
  from?: Date;

  @IsIsoDate({ endOfDay: true })
  @IsOptional()
  to?: Date;

  /** Por folio: desc muestra primero las más nuevas. */
  @IsOneOf(SortDirection)
  sort: SortDirection = SortDirection.DESC;
}
