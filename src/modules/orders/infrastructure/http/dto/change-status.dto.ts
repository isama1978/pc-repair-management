import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import {
  IsOneOf,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { WorkOrderStatus } from '../../../domain/work-order-status';

export class ChangeStatusDto {
  @ApiProperty({ example: 'DIAGNOSTICANDO' })
  @IsOneOf(WorkOrderStatus)
  status: WorkOrderStatus;

  @ApiProperty({ example: 'Empieza la revisión' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  notes: string;
}
