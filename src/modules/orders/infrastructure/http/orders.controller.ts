/* ORDERS CONTROLLER
   The entry point for HTTP requests related to repair orders.
*/
import {
  Controller,
  Delete,
  Post,
  Body,
  Patch,
  Param,
  Get,
} from '@nestjs/common';
import { CreateOrderUseCase } from '../../application/create-order.use-case';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ParseIdPipe,
  parseStatusPipe,
} from '../../../../common/validation/pipes';
import { GetUser } from '../../../../common/decorators/get-user.decorator';
import type { Actor } from '../../../common/domain/actor';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderStatusUseCase } from '../../application/update-order-status.use-case';
import { FindAllOrdersUseCase } from '../../application/find-all-orders.use-case';
import { FindOrdersByTechnicianUseCase } from '../../application/find-orders-by-technician.use-case';
import { GetOrderHistoryUseCase } from '../../application/get-order-history.use-case';
import { DeliverOrderUseCase } from '../../application/deliver-order.use-case';
import { CancelOrderUseCase } from '../../application/cancel-order.use-case';
import { FindInventoryItemsByOrderIdUseCase } from '../../application/find-inventory-item-by-order-id.use-case';
import { GetOrderUseCase } from '../../application/get-order.use-case';
import { WorkOrderStatus } from '../../domain/work-order-status';
import {
  toOrderDetailResponse,
  toOrderHistoryResponse,
  toOrderPartResponse,
  toOrderResponse,
} from './responses/order.response';
import { CreateOrderPartDto } from './dto/create-order-part.dto';
import { RemovePartFromOrderUseCase } from '../../application/remove-part-from-order.use-case';
import { AddPartToOrderUseCase } from '../../application/add-part-to-order.use-case';
import { FindOrdersByClientDniUseCase } from '../../application/find-orders-by-client-dni.use-case';
import { FindOrdersBySerialNumberUseCase } from '../../application/find-orders-by-client-serial-number.use-case';
import { FindOrdersByStatusUseCase } from '../../application/find-orders-by-client-status.use-case';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly getOrderUseCase: GetOrderUseCase,
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase,
    private readonly findAllOrdersUseCase: FindAllOrdersUseCase,
    private readonly findOrdersByTechnicianUseCase: FindOrdersByTechnicianUseCase,
    private readonly getOrderHistoryUseCase: GetOrderHistoryUseCase,
    private readonly deliverOrderUseCase: DeliverOrderUseCase,
    private readonly cancelOrderUseCase: CancelOrderUseCase,
    private readonly findInventoryItemsByOrderIdUseCase: FindInventoryItemsByOrderIdUseCase,
    private readonly addPartToOrderUseCase: AddPartToOrderUseCase,
    private readonly removePartFromOrderUseCase: RemovePartFromOrderUseCase,
    private readonly findOrdersByClientDniUseCase: FindOrdersByClientDniUseCase,
    private readonly findOrdersBySerialNumberUseCase: FindOrdersBySerialNumberUseCase,
    private readonly findOrdersByStatusUseCase: FindOrdersByStatusUseCase,
  ) {}

  @Post()
  async create(
    @Body() createOrderDto: CreateOrderDto,
    @GetUser('userId') technicianId: string,
  ) {
    const id = await this.createOrderUseCase.execute({
      ...createOrderDto,
      technicianId,
    });
    return this.getDetail(id);
  }

  @Patch(':id')
  async updateStatus(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body() updateOrderDto: UpdateOrderDto,
  ) {
    await this.updateOrderStatusUseCase.execute(id, user, updateOrderDto);
    return this.getDetail(id);
  }

  @Get()
  async findAll() {
    const orders = await this.findAllOrdersUseCase.execute();
    return orders.map(toOrderResponse);
  }

  @Get('my-orders')
  async findMyOrders(@GetUser('userId') technicianId: string) {
    // Fíjate: Sacamos el ID del TOKEN, no del body ni de la URL
    const orders =
      await this.findOrdersByTechnicianUseCase.execute(technicianId);
    return orders.map(toOrderResponse);
  }

  @Get(':id')
  async findOne(@Param('id', ParseIdPipe) id: string) {
    return this.getDetail(id);
  }

  @Get(':id/history')
  async getHistory(@Param('id', ParseIdPipe) id: string) {
    const history = await this.getOrderHistoryUseCase.execute(id);
    return history.map(toOrderHistoryResponse);
  }

  @Patch(':id/cancel')
  async cancelOrder(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body('notes') notes: string,
  ) {
    await this.cancelOrderUseCase.execute(id, user, notes);
    return this.getDetail(id);
  }

  @Patch(':id/deliver')
  async deliverOrder(
    @Param('id', ParseIdPipe) id: string,
    @GetUser() user: Actor,
    @Body('notes') notes: string,
  ) {
    await this.deliverOrderUseCase.execute(id, user, notes);
    return this.getDetail(id);
  }

  @Get(':id/parts') // El :id es el orderId
  async getOrderParts(@Param('id', ParseIdPipe) id: string) {
    const parts = await this.findInventoryItemsByOrderIdUseCase.execute(id);
    return parts.map(toOrderPartResponse);
  }

  @Get(':dni/dni')
  async getOrdersByDni(@Param('dni') dni: string) {
    const orders = await this.findOrdersByClientDniUseCase.execute(dni);
    return orders.map(toOrderResponse);
  }

  @Get(':serialNumber/serial-number')
  async getOrdersBySerialNumber(@Param('serialNumber') serialNumber: string) {
    const orders =
      await this.findOrdersBySerialNumberUseCase.execute(serialNumber);
    return orders.map(toOrderResponse);
  }

  @Get(':status/orders')
  async getOrdersByStatus(
    @Param('status', parseStatusPipe(WorkOrderStatus)) status: WorkOrderStatus,
  ) {
    const orders = await this.findOrdersByStatusUseCase.execute(status);
    return orders.map(toOrderResponse);
  }

  @Post(':id/parts')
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
