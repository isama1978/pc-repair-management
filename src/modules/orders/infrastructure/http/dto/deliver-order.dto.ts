import { IsOptional, IsString } from 'class-validator';
import { Trim } from '../../../../../shared/infrastructure/http/validation/decorators';

export class DeliverOrderDto {
  @Trim()
  @IsString()
  @IsOptional()
  notes?: string;
}
