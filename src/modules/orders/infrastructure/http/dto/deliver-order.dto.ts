import { IsOptional, IsString } from 'class-validator';
import { Trim } from '../../../../../common/validation/decorators';

export class DeliverOrderDto {
  @Trim()
  @IsString()
  @IsOptional()
  notes?: string;
}
