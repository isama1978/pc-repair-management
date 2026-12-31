import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Trim } from '../../../../../shared/infrastructure/http/validation/decorators';
import { PageQueryDto } from '../../../../../shared/infrastructure/http/validation/page-query.dto';

export class SearchClientsDto extends PageQueryDto {
  /** Parte del nombre. */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  name?: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @IsOptional()
  dni?: string;
}
