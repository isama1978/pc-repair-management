import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({
    example: 'Diagnóstico terminado',
    description: 'Queda en el historial.',
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MinChars(5)
  notes: string;

  @ApiPropertyOptional({ example: 'Laptop' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  @NotNull()
  equipmentType?: string;

  @ApiPropertyOptional({ example: 'Dell' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  @NotNull()
  brand?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Latitude 5420',
  })
  @IsString()
  @IsOptional()
  @MaxChars(50)
  model?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'SN-12345' })
  @IsString()
  @IsOptional()
  @MaxChars(100)
  serialNumber?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Tapa rayada' })
  @IsString()
  @IsOptional()
  aestheticCondition?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Fuente quemada',
  })
  @IsString()
  @IsOptional()
  technicalDiagnosis?: string | null;

  @ApiPropertyOptional({ minimum: 0, example: 150 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @NotNull()
  laborCost?: number;

  /** Fecha de entrega prevista. */
  @ApiPropertyOptional({
    nullable: true,
    example: '2026-12-31',
    description: 'Entrega prevista.',
  })
  @IsIsoDate()
  @IsOptional()
  deliveryDate?: Date | null;
}
