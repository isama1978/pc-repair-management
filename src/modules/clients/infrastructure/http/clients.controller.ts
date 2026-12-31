import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ParseIdPipe } from '../../../../common/validation/pipes';
import { CreateClientUseCase } from '../../application/create-client.use-case';
import { FindClientByDniUseCase } from '../../application/find-client-by-dni.use-case';
import { FindClientByNameUseCase } from '../../application/find-client-by-name.use-case';
import { UpdateClientUseCase } from '../../application/update-client.use-case';
import { CreateClientDto } from './dto/create-client-dto';
import { UpdateClientDto } from './dto/update-client-dto';
import { toClientResponse } from './responses/client.response';

@Controller('clients')
export class ClientController {
  constructor(
    private readonly createClientUseCase: CreateClientUseCase,
    private readonly findClientByDniUseCase: FindClientByDniUseCase,
    private readonly findClientByNameUseCase: FindClientByNameUseCase,
    private readonly updateClientUseCase: UpdateClientUseCase,
  ) {}

  @Post()
  async create(@Body() dto: CreateClientDto) {
    const client = await this.createClientUseCase.execute(
      dto.fullname,
      dto.phone,
      dto.email,
      dto.address,
      dto.notes,
      dto.dni,
    );
    return toClientResponse(client);
  }

  @Get('dni/:dni')
  async findByDni(@Param('dni') dni: string) {
    return toClientResponse(await this.findClientByDniUseCase.execute(dni));
  }

  @Get('name/:name')
  async searchByName(@Param('name') name: string) {
    const clients = await this.findClientByNameUseCase.execute(name);
    return clients.map(toClientResponse);
  }

  @Patch('id/:id')
  async updateById(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return toClientResponse(await this.updateClientUseCase.execute(id, dto));
  }
}
