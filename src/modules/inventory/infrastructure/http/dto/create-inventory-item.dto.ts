import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsNumber,
} from 'class-validator';
import { MaxChars } from '../../../../../shared/infrastructure/http/validation/decorators';

export class CreateInventoryItemDto {
  @ApiProperty({ example: 'Disco SSD 960GB' })
  @IsString()
  @IsNotEmpty()
  @MaxChars(100)
  nameKey: string;

  @ApiProperty({ example: 'SSD-960' })
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  sku: string;

  @ApiProperty({ example: 'Almacenamiento' })
  @IsString()
  @IsNotEmpty()
  @MaxChars(50)
  category: string;

  @ApiProperty({ type: 'integer', example: 10 })
  @IsInt()
  stock: number;

  @ApiProperty({ example: 85.5, description: 'Hasta 2 decimales.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  unitPrice: number;

  @ApiPropertyOptional({
    type: 'integer',
    default: 2,
    description: 'Con este stock o menos, se marca como bajo.',
  })
  @IsInt()
  @IsOptional()
  minStockAlert?: number;
}
