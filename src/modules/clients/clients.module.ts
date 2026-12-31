import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreateClientUseCase } from './application/create-client.use-case';
import { QueryClientsUseCase } from './application/query-clients.use-case';
import { UpdateClientUseCase } from './application/update-client.use-case';
import { ClientRepository } from './domain/client.repository';
import { ClientController } from './infrastructure/http/clients.controller';
import { ClientOrmEntity } from './infrastructure/persistence/client.orm-entity';
import { TypeOrmClientRepository } from './infrastructure/persistence/typeorm-client.repository';

@Module({
  imports: [TypeOrmModule.forFeature([ClientOrmEntity])],
  controllers: [ClientController],
  providers: [
    QueryClientsUseCase,
    CreateClientUseCase,
    UpdateClientUseCase,
    { provide: ClientRepository, useClass: TypeOrmClientRepository },
  ],
})
export class ClientsModule {}
