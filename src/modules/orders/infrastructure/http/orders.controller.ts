import {
  Controller,
  Delete,
  Post,
  Body,
  Patch,
  Param,
  Get,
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
import { CreateOrderUseCase } from '../../application/create-order.use-case';
import { CreateOrderDto } from './dto/create-order.dto';
import { ParseIdPipe } from '../../../../shared/infrastructure/http/validation/pipes';
import { GetUser } from '../../../../shared/infrastructure/http/decorators/get-user.decorator';
import type { Actor } from '../../../../shared/domain/actor';
import { UpdateOrderDto } from './dto/update-order.dto';
import { ChangeOrderStatusUseCase } from '../../application/change-order-status.use-case';
import { EditOrderUseCase } from '../../application/edit-order.use-case';
import { ChangeStatusDto } from './dto/change-status.dto';
import { SearchOrdersUseCase } from '../../application/search-orders.use-case';
import { CancelOrderDto } from './dto/cancel-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';
import { CURRENT_USER, SearchOrdersDto } from './dto/search-orders.dto';
import { GetOrderHistoryUseCase } from '../../application/get-order-history.use-case';
import { DeliverOrderUseCase } from '../../application/deliver-order.use-case';
import { CancelOrderUseCase } from '../../application/cancel-order.use-case';
import { GetOrderPartsUseCase } from '../../application/get-order-parts.use-case';
import { GetOrderUseCase } from '../../application/get-order.use-case';
import {
  OrderDetailResponse,
  OrderHistoryResponse,
  OrderPartResponse,
  OrderResponse,
  toOrderDetailResponse,
  toOrderHistoryResponse,
  toOrderPartResponse,
  toOrderResponse,
} from './responses/order.response';
import { CreateOrderPartDto } from './dto/create-order-part.dto';
import { RemovePartFromOrderUseCase } from '../../application/remove-part-from-order.use-case';
import { AddPartToOrderUseCase } from '../../application/add-part-to-order.use-case';

@ApiTags('Órdenes')
@ApiErrors({ 401: ['UNAUTHORIZED'] })
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly getOrderUseCase: GetOrderUseCase,
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly editOrderUseCase: EditOrderUseCase,
    private readonly changeOrderStatusUseCase: ChangeOrderStatusUseCase,
    private readonly searchOrdersUseCase: SearchOrdersUseCase,
    private readonly getOrderHistoryUseCase: GetOrderHistoryUseCase,
    private readonly deliverOrderUseCase: DeliverOrderUseCase,
    private readonly cancelOrderUseCase: CancelOrderUseCase,
    private readonly getOrderPartsUseCase: GetOrderPartsUseCase,
    private readonly addPartToOrderUseCase: AddPartToOrderUseCase,
    private readonly removePartFromOrderUseCase: RemovePartFromOrderUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Registrar el ingreso de un equipo' })
  @ApiCreatedResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'LABOR_COST_CANNOT_BE_NEGATIVE'],
    404: ['CLIENT_NOT_FOUND'],
  })
  async create(
    @Body() { notes, ...data }: CreateOrderDto,
    @GetUser('userId') technicianId: string,
  ) {
    const id = await this.createOrderUseCase.execute(
      { ...data, technicianId },
      notes,
    );
    return this.getDetail(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Registrar el diagnóstico y los datos del equipo' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: [
      'VALIDATION_ERROR',
      'INVALID_ID',
      'CANNOT_UPDATE_CANCELLED_ORDER',
      'CANNOT_UPDATE_DELIVERED_ORDER',
    ],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND'],
  })
  async edit(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() { notes, ...details }: UpdateOrderDto,
  ) {
    await this.editOrderUseCase.execute(id, user, details, notes);
    return this.getDetail(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Cambiar el estado' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: [
      'VALIDATION_ERROR',
      'INVALID_ID',
      'INVALID_STATUS_TRANSITION',
      'USE_CANCEL_OPERATION',
      'USE_DELIVER_OPERATION',
    ],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND'],
  })
  async changeStatus(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() { status, notes }: ChangeStatusDto,
  ) {
    await this.changeOrderStatusUseCase.execute(id, user, status, notes);
    return this.getDetail(id);
  }

  @Get()
  @ApiOperation({ summary: 'Buscar órdenes' })
  @ApiPage(OrderResponse)
  @ApiErrors({ 400: ['VALIDATION_ERROR'] })
  async search(
    @Query() query: SearchOrdersDto,
    @GetUser('userId') userId: string,
  ) {
    const { page, limit, sort } = query;
    const { orders, total } = await this.searchOrdersUseCase.execute(
      {
        status: query.status,
        technicianId:
          query.technicianId === CURRENT_USER ? userId : query.technicianId,
        clientDni: query.dni,
        serialNumber: query.serialNumber,
        createdFrom: query.from,
        createdTo: query.to,
      },
      { page, limit, direction: sort },
    );
    return { items: orders.map(toOrderResponse), total, page, limit };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver una orden con sus repuestos' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ORDER_NOT_FOUND'] })
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return this.getDetail(id);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'Ver el historial' })
  @ApiOkResponse({ type: [OrderHistoryResponse] })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ORDER_NOT_FOUND'] })
  async getHistory(@Param('id', ParseIdPipe) id: string) {
    const history = await this.getOrderHistoryUseCase.execute(id);
    return history.map(toOrderHistoryResponse);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancelar y devolver los repuestos al stock' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: ['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_STATUS_TRANSITION'],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND'],
  })
  async cancelOrder(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() { reason }: CancelOrderDto,
  ) {
    await this.cancelOrderUseCase.execute(id, user, reason);
    return this.getDetail(id);
  }

  @Patch(':id/deliver')
  @ApiOperation({ summary: 'Entregar el equipo' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: ['INVALID_ID', 'INVALID_STATUS_TRANSITION'],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND'],
  })
  async deliverOrder(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() { notes }: DeliverOrderDto,
  ) {
    await this.deliverOrderUseCase.execute(id, user, notes);
    return this.getDetail(id);
  }

  @Get(':id/parts')
  @ApiOperation({ summary: 'Ver los repuestos de una orden' })
  @ApiOkResponse({ type: [OrderPartResponse] })
  @ApiErrors({ 400: ['INVALID_ID'], 404: ['ORDER_NOT_FOUND'] })
  async getOrderParts(@Param('id', ParseIdPipe) id: string) {
    const parts = await this.getOrderPartsUseCase.execute(id);
    return parts.map(toOrderPartResponse);
  }

  @Post(':id/parts')
  @ApiOperation({ summary: 'Usar un repuesto' })
  @ApiCreatedResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: [
      'VALIDATION_ERROR',
      'INVALID_ID',
      'INSUFFICIENT_STOCK',
      'CANNOT_CHANGE_PARTS_IN_STATUS',
      'ITEM_INACTIVE',
    ],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND', 'ITEM_NOT_FOUND'],
  })
  async addOrderPart(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() createOrderPartDto: CreateOrderPartDto,
  ) {
    await this.addPartToOrderUseCase.execute({
      orderId: id,
      partId: createOrderPartDto.partId,
      quantity: createOrderPartDto.quantity,
      actor: user,
    });
    return this.getDetail(id);
  }

  // orderPartId es el id que devuelve GET /orders/:id/parts, no el del repuesto
  @Delete(':id/parts/:orderPartId')
  @ApiOperation({ summary: 'Quitar un repuesto y devolverlo al stock' })
  @ApiOkResponse({ type: OrderDetailResponse })
  @ApiErrors({
    400: ['INVALID_ID', 'CANNOT_CHANGE_PARTS_IN_STATUS'],
    403: ['ORDER_NOT_ASSIGNED_TO_USER'],
    404: ['ORDER_NOT_FOUND', 'ORDER_PART_NOT_FOUND'],
  })
  async removeOrderPart(
    @Param('id', ParseIdPipe) id: string,
    @Param('orderPartId', ParseIdPipe) orderPartId: string,
    @GetUser() user: Actor,
  ) {
    await this.removePartFromOrderUseCase.execute({
      orderId: id,
      orderPartId,
      actor: user,
    });
    return this.getDetail(id);
  }

  // Toda operación sobre una orden responde lo mismo que GET /orders/:id
  private async getDetail(id: string) {
    const { order, parts } = await this.getOrderUseCase.execute(id);
    return toOrderDetailResponse(order, parts);
  }
}
