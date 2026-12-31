import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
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
import { toInventoryItemResponse } from './responses/inventory-item.response';
import { toStockMovementResponse } from './responses/stock-movement.response';

@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly queryInventory: QueryInventoryUseCase,
    private readonly createItem: CreateInventoryItemUseCase,
    private readonly updateItem: UpdateInventoryItemUseCase,
    private readonly adjustStock: AdjustStockUseCase,
  ) {}

  @Get()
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
  async searchMovements(@Query() query: SearchMovementsDto) {
    const { page, limit, partId, orderId } = query;
    const { items, total } = await this.queryInventory.searchMovements(
      { partId, orderId },
      { page, limit },
    );
    return { items: items.map(toStockMovementResponse), total, page, limit };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return toInventoryItemResponse(await this.queryInventory.findById(id));
  }

  @Roles(UserRole.ADMIN)
  @Post()
  async create(
    @Body() dto: CreateInventoryItemDto,
    @GetUser('userId') userId: string,
  ) {
    return toInventoryItemResponse(await this.createItem.execute(dto, userId));
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() dto: UpdateInventoryItemDto,
  ) {
    return toInventoryItemResponse(await this.updateItem.execute(id, dto));
  }

  /** Ingreso de mercadería. */
  @Roles(UserRole.ADMIN)
  @Patch(':id/increase')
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
  async deactivate(@Param('id', ParseIdPipe) id: string) {
    return toInventoryItemResponse(await this.updateItem.setActive(id, false));
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id/activate')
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
