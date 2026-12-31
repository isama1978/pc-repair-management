import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import {
  IsIsoDate,
  IsOneOf,
  MaxChars,
  MinChars,
} from '../../../../../common/validation/decorators';
import { WorkOrderStatus } from '../../../domain/work-order.entity';

export class UpdateOrderDto {
  @IsOneOf(WorkOrderStatus)
  @IsOptional()
  status?: WorkOrderStatus;

  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  notes: string;

  @IsIsoDate()
  @IsOptional()
  deliveryDate?: Date; // Fecha de entrega prevista

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  laborCost?: number;

  @IsString()
  @IsOptional()
  technicalDiagnosis?: string;

  @IsString()
  @IsOptional()
  @MaxChars(100)
  serialNumber?: string;

  @IsString()
  @IsOptional()
  aestheticCondition?: string;
}
