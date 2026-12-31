import { IsNotEmpty, IsString } from 'class-validator';
import {
  IsOneOf,
  MinChars,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';
import { WorkOrderStatus } from '../../../domain/work-order-status';

export class ChangeStatusDto {
  @IsOneOf(WorkOrderStatus)
  status: WorkOrderStatus;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  notes: string;
}
