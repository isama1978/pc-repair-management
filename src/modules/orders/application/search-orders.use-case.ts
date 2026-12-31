import { Injectable } from '@nestjs/common';
import {
  OrderFilters,
  OrderPage,
  OrderPageRequest,
  WorkOrderRepository,
} from '../domain/work-order.repository';

@Injectable()
export class SearchOrdersUseCase {
  constructor(private readonly repository: WorkOrderRepository) {}

  async execute(
    filters: OrderFilters,
    page: OrderPageRequest,
  ): Promise<OrderPage> {
    return this.repository.search(filters, page);
  }
}
