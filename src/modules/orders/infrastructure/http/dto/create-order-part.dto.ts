import { IsInt, IsNotEmpty, IsUUID } from 'class-validator';

export class CreateOrderPartDto {
  @IsUUID()
  @IsNotEmpty()
  partId: string;

  @IsInt()
  quantity: number;
}
