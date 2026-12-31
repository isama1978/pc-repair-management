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
import { GetUser } from '../../../../shared/infrastructure/http/decorators/get-user.decorator';
import { Roles } from '../../../../shared/infrastructure/http/decorators/roles.decorator';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { UserRole } from '../../../../shared/domain/user-role';
import { AdjustStockUseCase } from '../../application/adjust-stock.use-case';
import { CreateInventoryItemUseCase } from '../../application/create-inventory-item.use-case';
import { QueryInventoryUseCase } from '../../application/query-inventory.use-case';
import { UpdateInventoryItemUseCase } from '../../application/update-inventory-item.use-case';
import { StockMovementType } from '../../domain/stock-movement';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import {
  SearchInventoryDto,
  SearchMovementsDto,
} from './dto/search-inventory.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';
import {
  InventoryItemResponse,
  toInventoryItemResponse,
} from './responses/inventory-item.response';
import {
  StockMovementResponse,
  toStockMovementResponse,
} from './responses/stock-movement.response';

@ApiTags('Inventario')
@ApiErrors({ 401: ['UNAUTHORIZED'] })
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly queryInventory: QueryInventoryUseCase,
    private readonly createItem: CreateInventoryItemUseCase,
    private readonly updateItem: UpdateInventoryItemUseCase,
    private readonly adjustStock: AdjustStockUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Buscar repuestos' })
  @ApiPage(InventoryItemResponse)
  @ApiErrors({ 400: ['VALIDATION_ERROR'] })
  async search(@Query() query: SearchInventoryDto) {
    const { page, limit, search, lowStock, includeInactive } = query;
    const { items, total } = await this.queryInventory.search(
      { search, lowStock, includeInactive },
      { page, limit },
    );
    return { items: items.map(toInventoryItemResponse), total, page, limit };
  }

  // Va antes que :id para que "movements" no se tome como un id
  @Get('movements')
  @ApiOperation({ summary: 'Ver los movimientos de stock' })
  @ApiPage(StockMovementResponse)
  @ApiErrors({ 400: ['VALIDATION_ERROR'] })
  async searchMovements(@Query() query: SearchMovementsDto) {
    const { page, limit, partId, orderId } = query;
    const { items, total } = await this.queryInventory.searchMovements(
      { partId, orderId },
      { page, limit },
    );
    return { items: items.map(toStockMovementResponse), total, page, limit };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver un repuesto' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ITEM_NOT_FOUND'] })
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toInventoryItemResponse(await this.queryInventory.findById(id));
  }

  @Roles(UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Dar de alta un repuesto' })
  @ApiCreatedResponse({ type: InventoryItemResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'PRICE_CANNOT_BE_NEGATIVE'],
    409: ['SKU_ALREADY_EXISTS'],
  })
  async create(
    @Body() dto: CreateInventoryItemDto,
    @GetUser('userId') userId: string,
  ) {
    return toInventoryItemResponse(await this.createItem.execute(dto, userId));
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Editar un repuesto' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'INVALID_ID'],
    404: ['ITEM_NOT_FOUND'],
    409: ['SKU_ALREADY_EXISTS'],
  })
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateInventoryItemDto,
  ) {
    return toInventoryItemResponse(await this.updateItem.execute(id, dto));
  }

  /** Ingreso de mercadería. */
  @Roles(UserRole.ADMIN)
  @Patch(':id/increase')
  @ApiOperation({ summary: 'Ingresar mercadería' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'INVALID_ID', 'ITEM_INACTIVE'],
    404: ['ITEM_NOT_FOUND'],
  })
  async increaseStock(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: AdjustStockDto,
    @GetUser('userId') userId: string,
  ) {
    return this.adjust(id, StockMovementType.ENTRY, dto, userId);
  }

  /** Mermas, roturas o correcciones. */
  @Roles(UserRole.ADMIN)
  @Patch(':id/decrease')
  @ApiOperation({ summary: 'Registrar una merma o corrección' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({
    400: [
      'VALIDATION_ERROR',
      'INVALID_ID',
      'INSUFFICIENT_STOCK',
      'ITEM_INACTIVE',
    ],
    404: ['ITEM_NOT_FOUND'],
  })
  async decreaseStock(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: AdjustStockDto,
    @GetUser('userId') userId: string,
  ) {
    return this.adjust(id, StockMovementType.WRITE_OFF, dto, userId);
  }

  /** Lo retira del catálogo sin borrarlo. */
  @Roles(UserRole.ADMIN)
  @Patch(':id/deactivate')
  @ApiOperation({ summary: 'Retirar del catálogo' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ITEM_NOT_FOUND'] })
  async deactivate(@Param('id', ParseIdPipe) id: string) {
    return toInventoryItemResponse(await this.updateItem.setActive(id, false));
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id/activate')
  @ApiOperation({ summary: 'Reincorporar al catálogo' })
  @ApiOkResponse({ type: InventoryItemResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ITEM_NOT_FOUND'] })
  async activate(@Param('id', ParseIdPipe) id: string) {
    return toInventoryItemResponse(await this.updateItem.setActive(id, true));
  }

  private async adjust(
    itemId: string,
    type: StockMovementType.ENTRY | StockMovementType.WRITE_OFF,
    { quantity, reason }: AdjustStockDto,
    userId: string,
  ) {
    return toInventoryItemResponse(
      await this.adjustStock.execute({
        itemId,
        type,
        quantity,
        reason,
        userId,
      }),
    );
  }
}
