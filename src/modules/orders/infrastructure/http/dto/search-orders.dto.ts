import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional()
  @IsOneOf(WorkOrderStatus)
  @IsOptional()
  status?: WorkOrderStatus;

  @ApiPropertyOptional({
    description: 'Id del técnico, o `me` para las propias.',
  })
  @ValidateIf((dto: SearchOrdersDto) => dto.technicianId !== CURRENT_USER)
  @IsUUID()
  @IsOptional()
  technicianId?: string;

  @ApiPropertyOptional({ description: 'DNI exacto del cliente.' })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  dni?: string;

  @ApiPropertyOptional({ description: 'Valor exacto.' })
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  serialNumber?: string;

  // Fecha de ingreso, con ambos extremos incluidos.
  @ApiPropertyOptional({
    example: '2026-01-01',
    description: 'Ingresadas desde.',
  })
  @IsIsoDate()
  @IsOptional()
  from?: Date;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Ingresadas hasta, inclusive.',
  })
  @IsIsoDate({ endOfDay: true })
  @IsOptional()
  to?: Date;

  /** Por folio: desc muestra primero las más nuevas. */
  @ApiPropertyOptional({
    default: SortDirection.DESC,
    description: '`desc` muestra primero las más nuevas.',
  })
  @IsOneOf(SortDirection)
  sort: SortDirection = SortDirection.DESC;
}
