import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsNotEmpty()
  clientId: string;

  @ApiPropertyOptional({
    deprecated: true,
    description: 'Se ignora: el nombre sale del cliente.',
  })
  @IsString()
  @IsOptional() // Opcional porque el ID es lo que manda, pero útil para logueo
  clientName?: string;

  @ApiProperty({ example: 'Laptop' })
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  equipmentType: string;

  @ApiProperty({ example: 'Dell' })
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  brand: string;

  @ApiPropertyOptional({ example: 'Latitude 5420' })
  @IsString()
  @IsOptional() // En SQL permites NULL en model
  @MaxChars(50)
  model?: string;

  @ApiPropertyOptional({ example: 'SN-12345' })
  @IsString()
  @IsOptional()
  @MaxChars(100)
  serialNumber?: string;

  @ApiPropertyOptional({ example: 'Tapa rayada' })
  @IsString()
  @IsOptional()
  aestheticCondition?: string;

  @ApiProperty({ example: 'No enciende' })
  @IsString()
  @IsNotEmpty()
  reportedFailure: string;

  @ApiPropertyOptional({ minimum: 0, example: 100 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  laborCost?: number;

  @ApiPropertyOptional({ example: 'Ingresa sin cargador' })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Entrega prevista.',
  })
  @IsIsoDate()
  @IsOptional()
  deliveryDate?: Date;
}
