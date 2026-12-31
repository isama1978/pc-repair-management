import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import {
  IsBooleanText,
  Trim,
} from '../../../../../common/validation/decorators';
import { PageQueryDto } from '../../../../../common/validation/page-query.dto';

export class SearchInventoryDto extends PageQueryDto {
  /** Parte del SKU o del nombre. */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  search?: string;

  @IsBooleanText()
  @IsOptional()
  lowStock?: boolean;

  @IsBooleanText()
  @IsOptional()
  includeInactive?: boolean;
}

export class SearchMovementsDto extends PageQueryDto {
  @IsUUID()
  @IsOptional()
  partId?: string;

  @IsUUID()
  @IsOptional()
  orderId?: string;
}
