import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsUUID } from 'class-validator';

export class CreateOrderPartDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Id del repuesto en el inventario.',
  })
  @IsUUID()
  @IsNotEmpty()
  partId: string;

  @ApiProperty({ type: 'integer', minimum: 1, example: 1 })
  @IsInt()
  quantity: number;
}
