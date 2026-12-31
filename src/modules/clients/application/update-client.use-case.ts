import { Injectable } from '@nestjs/common';
import { Client, ClientData } from '../domain/client.entity';
import { ClientRepository } from '../domain/client.repository';
import { ClientNotFoundException } from '../domain/exceptions/client-not-found.exception';

@Injectable()
export class UpdateClientUseCase {
  constructor(private readonly clientRepository: ClientRepository) {}

  async execute(id: string, changes: Partial<ClientData>): Promise<Client> {
    const client = await this.clientRepository.findById(id);
    if (!client) throw new ClientNotFoundException();

    client.update(changes);
    await this.clientRepository.update(client);
    return client;
  }
}
