import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Trim } from '../../../../../shared/infrastructure/http/validation/decorators';

export class DeliverOrderDto {
  @ApiPropertyOptional({ example: 'Retira el titular' })
  @Trim()
  @IsString()
  @IsOptional()
  notes?: string;
}
