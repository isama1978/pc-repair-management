import { Injectable } from '@nestjs/common';
import { Client, ClientData } from '../domain/client.entity';
import { ClientRepository } from '../domain/client.repository';

@Injectable()
export class CreateClientUseCase {
  constructor(private readonly clientRepository: ClientRepository) {}

  async execute(data: ClientData): Promise<Client> {
    return this.clientRepository.save(Client.create(data));
  }
}
