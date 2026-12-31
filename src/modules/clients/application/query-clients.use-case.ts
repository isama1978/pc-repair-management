import { Injectable } from '@nestjs/common';
import { PageRequest } from '../../../shared/domain/page';
import { Client } from '../domain/client.entity';
import { ClientFilters, ClientRepository } from '../domain/client.repository';
import { ClientNotFoundException } from '../domain/exceptions/client-not-found.exception';

@Injectable()
export class QueryClientsUseCase {
  constructor(private readonly clientRepository: ClientRepository) {}

  async findById(id: string): Promise<Client> {
    const client = await this.clientRepository.findById(id);
    if (!client) throw new ClientNotFoundException();
    return client;
  }

  async search(filters: ClientFilters, page: PageRequest) {
    return this.clientRepository.search(filters, page);
  }
}
