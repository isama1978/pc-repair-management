import { Controller, Get, Post, Patch, Body, Param } from '@nestjs/common';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { ParseIdPipe } from '../../../../common/validation/pipes';
import { UserRole } from '../../../auth/domain/user.entity';
import { InventoryService } from '../../application/inventory.service';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';
import { toInventoryItemResponse } from './responses/inventory-item.response';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // 1. Obtener todo el catálogo de repuestos
  @Get()
  async findAll() {
    const items = await this.inventoryService.findAll();
    return items.map(toInventoryItemResponse);
  }

  // 2. Nueva ruta específica para ítems con stock bajo
  @Get('low-stock')
  async findLowStockItems() {
    const items = await this.inventoryService.findLowStockItems();
    return items.map(toInventoryItemResponse);
  }

  // 3. Crear un nuevo ítem en el catálogo
  @Roles(UserRole.ADMIN)
  @Post()
  async create(@Body() createDto: CreateInventoryItemDto) {
    return toInventoryItemResponse(
      await this.inventoryService.create(createDto),
    );
  }

  // 4. Actualizar datos básicos (Precio, Nombre, Categoría)
  @Roles(UserRole.ADMIN)
  @Patch(':id')
  async update(
    @Param('id', ParseIdPipe) id: string,
    @Body() updateDto: UpdateInventoryItemDto,
  ) {
    return toInventoryItemResponse(
      await this.inventoryService.update(id, updateDto),
    );
  }

  // 5. Ajuste manual de stock (Entrada de mercadería)
  @Roles(UserRole.ADMIN)
  @Patch(':id/increase')
  async increaseStock(
    @Param('id', ParseIdPipe) id: string,
    @Body() { quantity }: AdjustStockDto,
  ) {
    return toInventoryItemResponse(
      await this.inventoryService.adjustStock(id, quantity, 'increase'),
    );
  }

  // 6. Ajuste manual de stock (Mermas o roturas)
  @Roles(UserRole.ADMIN)
  @Patch(':id/decrease')
  async decreaseStock(
    @Param('id', ParseIdPipe) id: string,
    @Body() { quantity }: AdjustStockDto,
  ) {
    return toInventoryItemResponse(
      await this.inventoryService.adjustStock(id, quantity, 'decrease'),
    );
  }
}
