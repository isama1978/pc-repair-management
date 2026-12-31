import { Client } from '../../../domain/client.entity';

export const toClientResponse = (client: Client) => ({
  id: client.id,
  dni: client.dni,
  fullname: client.fullname,
  phone: client.phone ?? null,
  email: client.email ?? null,
  address: client.address ?? null,
  notes: client.notes ?? null,
});
