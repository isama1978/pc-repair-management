import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import {
  IsIsoDate,
  MaxChars,
  MinChars,
  NotNull,
  Trim,
} from '../../../../../shared/infrastructure/http/validation/decorators';

/**
 * Solo se envían los campos que cambian; null borra los que son opcionales.
 * El estado y el total no se editan: tienen sus propias reglas.
 */
export class UpdateOrderDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  notes: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  @NotNull()
  equipmentType?: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  @NotNull()
  brand?: string;

  @IsString()
  @IsOptional()
  @MaxChars(50)
  model?: string | null;

  @IsString()
  @IsOptional()
  @MaxChars(100)
  serialNumber?: string | null;

  @IsString()
  @IsOptional()
  aestheticCondition?: string | null;

  @IsString()
  @IsOptional()
  technicalDiagnosis?: string | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @NotNull()
  laborCost?: number;

  /** Fecha de entrega prevista. */
  @IsIsoDate()
  @IsOptional()
  deliveryDate?: Date | null;
}
