import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrors } from '../../../../shared/infrastructure/http/docs/api-errors.decorator';
import { ApiPage } from '../../../../shared/infrastructure/http/docs/api-page.decorator';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { CreateClientUseCase } from '../../application/create-client.use-case';
import { QueryClientsUseCase } from '../../application/query-clients.use-case';
import { UpdateClientUseCase } from '../../application/update-client.use-case';
import { CreateClientDto } from './dto/create-client.dto';
import { SearchClientsDto } from './dto/search-clients.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { ClientResponse, toClientResponse } from './responses/client.response';

@ApiTags('Clientes')
@ApiErrors({ 401: ['UNAUTHORIZED'] })
@Controller('clients')
export class ClientController {
  constructor(
    private readonly queryClients: QueryClientsUseCase,
    private readonly createClient: CreateClientUseCase,
    private readonly updateClient: UpdateClientUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Buscar clientes' })
  @ApiPage(ClientResponse)
  @ApiErrors({ 400: ['VALIDATION_ERROR'] })
  async search(@Query() { name, dni, page, limit }: SearchClientsDto) {
    const { items, total } = await this.queryClients.search(
      { name, dni },
      { page, limit },
    );
    return { items: items.map(toClientResponse), total, page, limit };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver un cliente' })
  @ApiOkResponse({ type: ClientResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['CLIENT_NOT_FOUND'] })
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toClientResponse(await this.queryClients.findById(id));
  }

  @Post()
  @ApiOperation({ summary: 'Registrar un cliente' })
  @ApiCreatedResponse({ type: ClientResponse })
  @ApiErrors({ 400: ['VALIDATION_ERROR'], 409: ['DNI_ALREADY_EXISTS'] })
  async create(@Body() dto: CreateClientDto) {
    return toClientResponse(await this.createClient.execute(dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar un cliente' })
  @ApiOkResponse({ type: ClientResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'INVALID_ID'],
    404: ['CLIENT_NOT_FOUND'],
    409: ['DNI_ALREADY_EXISTS'],
  })
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateClientDto,
  ) {
    return toClientResponse(await this.updateClient.execute(id, dto));
  }
}
