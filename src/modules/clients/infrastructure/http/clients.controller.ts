import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { CreateClientUseCase } from '../../application/create-client.use-case';
import { QueryClientsUseCase } from '../../application/query-clients.use-case';
import { UpdateClientUseCase } from '../../application/update-client.use-case';
import { CreateClientDto } from './dto/create-client.dto';
import { SearchClientsDto } from './dto/search-clients.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { toClientResponse } from './responses/client.response';

@Controller('clients')
export class ClientController {
  constructor(
    private readonly queryClients: QueryClientsUseCase,
    private readonly createClient: CreateClientUseCase,
    private readonly updateClient: UpdateClientUseCase,
  ) {}

  @Get()
  async search(@Query() { name, dni, page, limit }: SearchClientsDto) {
    const { items, total } = await this.queryClients.search(
      { name, dni },
      { page, limit },
    );
    return { items: items.map(toClientResponse), total, page, limit };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toClientResponse(await this.queryClients.findById(id));
  }

  @Post()
  async create(@Body() dto: CreateClientDto) {
    return toClientResponse(await this.createClient.execute(dto));
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return toClientResponse(await this.updateClient.execute(id, dto));
  }
}
