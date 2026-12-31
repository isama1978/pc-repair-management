import { Injectable } from '@nestjs/common';
import {
  OrderFilters,
  OrderPage,
  PageRequest,
  WorkOrderRepository,
} from '../domain/work-order.repository';

@Injectable()
export class SearchOrdersUseCase {
  constructor(private readonly repository: WorkOrderRepository) {}

  async execute(filters: OrderFilters, page: PageRequest): Promise<OrderPage> {
    return this.repository.search(filters, page);
  }
}
