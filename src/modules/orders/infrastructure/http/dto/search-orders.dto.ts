import { Type } from 'class-transformer';
import {
  Allow,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
} from 'class-validator';
import {
  AtLeast,
  AtMost,
  IsIsoDate,
  IsOneOf,
} from '../../../../../common/validation/decorators';
import { WorkOrderStatus } from '../../../domain/work-order-status';

/** Valor de technicianId que representa a quien hace el pedido. */
export const CURRENT_USER = 'me';

export enum SortDirection {
  ASC = 'asc',
  DESC = 'desc',
}

export class SearchOrdersDto {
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

  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(1_000_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @AtLeast(1)
  @AtMost(100)
  limit: number = 20;

  /** Por folio: desc muestra primero las más nuevas. */
  @IsOneOf(SortDirection)
  sort: SortDirection = SortDirection.DESC;

  // Los usa nestjs-i18n para elegir el idioma.
  @Allow()
  lang?: string;

  @Allow()
  l?: string;
}
