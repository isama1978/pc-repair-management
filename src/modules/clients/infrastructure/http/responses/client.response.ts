import { ApiProperty } from '@nestjs/swagger';
import { Client } from '../../../domain/client.entity';

export class ClientResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '30111222' })
  dni: string;

  @ApiProperty({ example: 'Clara Cliente' })
  fullname: string;

  @ApiProperty({ type: String, nullable: true, example: '11 5555-1234' })
  phone: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'clara@example.com' })
  email: string | null;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;
}

export const toClientResponse = (client: Client): ClientResponse => ({
  id: client.id!,
  dni: client.dni,
  fullname: client.fullname,
  phone: client.phone ?? null,
  email: client.email ?? null,
  address: client.address ?? null,
  notes: client.notes ?? null,
});
