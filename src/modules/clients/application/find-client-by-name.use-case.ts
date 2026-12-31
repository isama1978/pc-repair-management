import { Injectable, Inject } from '@nestjs/common';
import { CLIENT_REPOSITORY } from '../domain/client.repository';
import { ClientRepository } from '../domain/client.repository';
import { Client } from '../domain/client.entity';

@Injectable()
export class FindClientByNameUseCase {
  constructor(
    @Inject(CLIENT_REPOSITORY)
    private readonly clientRepository: ClientRepository,
  ) {}

  async execute(name: string): Promise<Client[]> {
    return this.clientRepository.searchByName(name);
  }
}
