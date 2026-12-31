import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Page, PageRequest } from '../../../../shared/domain/page';
import { contains } from '../../../../shared/infrastructure/persistence/contains';
import { isUniqueViolation } from '../../../../shared/infrastructure/persistence/postgres-errors';
import { Client } from '../../domain/client.entity';
import {
  ClientFilters,
  ClientRepository,
} from '../../domain/client.repository';
import { DniAlreadyExistsException } from '../../domain/exceptions/dni-already-exists.exception';
import { ClientOrmEntity } from './client.orm-entity';

@Injectable()
export class TypeOrmClientRepository implements ClientRepository {
  constructor(
    @InjectRepository(ClientOrmEntity)
    private readonly clientRepository: Repository<ClientOrmEntity>,
  ) {}

  async save(client: Client): Promise<Client> {
    const saved = await this.clientRepository
      .save(this.clientRepository.create(this.toColumns(client)))
      .catch(this.translateError(client.dni));
    return this.toDomain(saved);
  }

  async update(client: Client): Promise<void> {
    await this.clientRepository
      .update(client.id!, this.toColumns(client))
      .catch(this.translateError(client.dni));
  }

  async findById(id: string): Promise<Client | null> {
    const orm = await this.clientRepository.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async search(
    { name, dni }: ClientFilters,
    { page, limit }: PageRequest,
  ): Promise<Page<Client>> {
    const [orms, total] = await this.clientRepository.findAndCount({
      where: { dni, fullname: name ? contains(name) : undefined },
      // El id desempata a los homónimos, para que la paginación sea estable.
      order: { fullname: 'ASC', id: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items: orms.map((orm) => this.toDomain(orm)), total };
  }

  private toColumns(client: Client) {
    const { fullname, phone, email, address, notes, dni } = client;
    return { fullname, phone, email, address, notes, dni };
  }

  private toDomain({ id, ...orm }: ClientOrmEntity): Client {
    const { fullname, phone, email, address, notes, dni } = orm;
    return new Client(id, { fullname, phone, email, address, notes, dni });
  }

  /** El DNI repetido lo detecta la base: así no hay carrera entre dos altas. */
  private translateError(dni: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) throw new DniAlreadyExistsException(dni);
      throw error;
    };
  }
}
