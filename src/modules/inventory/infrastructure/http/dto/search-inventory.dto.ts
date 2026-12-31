import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  IsBooleanText,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { PageQueryDto } from '../../../../../shared/infrastructure/http/validation/page-query.dto';

export class SearchInventoryDto extends PageQueryDto {
  /** Parte del SKU o del nombre. */
  @ApiPropertyOptional({ description: 'Parte del SKU o del nombre.' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ description: 'Solo los que tienen stock bajo.' })
  @IsBooleanText()
  @IsOptional()
  lowStock?: boolean;

  @ApiPropertyOptional({ description: 'Incluye los retirados del catálogo.' })
  @IsBooleanText()
  @IsOptional()
  includeInactive?: boolean;
}

export class SearchMovementsDto extends PageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsUUID()
  @IsOptional()
  partId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsUUID()
  @IsOptional()
  orderId?: string;
}
