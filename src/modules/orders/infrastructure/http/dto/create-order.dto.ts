import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsNumber,
} from 'class-validator';
import {
  IsIsoDate,
  MaxChars,
} from '../../../../../shared/infrastructure/http/validation/decorators';

export class CreateOrderDto {
  @IsUUID()
  @IsNotEmpty()
  clientId: string;

  @IsString()
  @IsOptional() // Opcional porque el ID es lo que manda, pero útil para logueo
  clientName?: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  equipmentType: string;

  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  brand: string;

  @IsString()
  @IsOptional() // En SQL permites NULL en model
  @MaxChars(50)
  model: string;

  @IsString()
  @IsOptional()
  @MaxChars(100)
  serialNumber?: string; // Nuevo: Clave para identificar el equipo único

  @IsString()
  @IsOptional()
  aestheticCondition?: string; // Nuevo: ¿Viene rayado? ¿Le falta un tornillo?

  @IsString()
  @IsNotEmpty()
  reportedFailure: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  laborCost?: number; // Costo de mano de obra inicial (presupuesto)

  @IsString()
  @IsOptional()
  notes?: string; // Nota inicial para el historial

  @IsIsoDate()
  @IsOptional()
  deliveryDate?: Date; // Fecha de entrega prevista
}
