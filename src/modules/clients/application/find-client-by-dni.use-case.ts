import { Injectable, Inject } from '@nestjs/common';
import { CLIENT_REPOSITORY } from '../domain/client.repository';
import { ClientRepository } from '../domain/client.repository';
import { ClientNotFoundException } from '../domain/exceptions/client-not-found.exception';
import { Client } from '../domain/client.entity';

@Injectable()
export class FindClientByDniUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY)
    private readonly clientRepository: ClientRepository,
  ) {}

  async execute(dni: string): Promise<Client> {
    const client = await this.clientRepository.findByDni(dni);
    if (!client) throw new ClientNotFoundException();
    return client;
  }
}
