import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { isUniqueViolation } from '../../../common/infrastructure/postgres-errors';
import { Client } from '../../domain/client.entity';
import { ClientRepository } from '../../domain/client.repository';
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
      .update(client.id || '', this.toColumns(client))
      .catch(this.translateError(client.dni));
  }

  async findById(id: string): Promise<Client | null> {
    const orm = await this.clientRepository.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findByDni(dni: string): Promise<Client | null> {
    const orm = await this.clientRepository.findOne({ where: { dni } });
    return orm ? this.toDomain(orm) : null;
  }

  async searchByName(name: string): Promise<Client[]> {
    const orms = await this.clientRepository.find({
      where: { fullname: Like(`%${name}%`) },
      order: { fullname: 'ASC' },
    });
    return orms.map((orm) => this.toDomain(orm));
  }

  async findAll(): Promise<Client[]> {
    const orms = await this.clientRepository.find();
    return orms.map((orm) => this.toDomain(orm));
  }

  private toColumns(client: Client) {
    const { fullname, phone, email, address, notes, dni } = client;
    return { fullname, phone, email, address, notes, dni };
  }

  private toDomain(orm: ClientOrmEntity): Client {
    return new Client(
      orm.id,
      orm.fullname,
      orm.phone,
      orm.email,
      orm.address,
      orm.notes,
      orm.dni,
    );
  }

  private translateError(dni: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) throw new DniAlreadyExistsException(dni);
      throw error;
    };
  }
}
