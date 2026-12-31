import { Test, TestingModule } from '@nestjs/testing';
import { UnitOfWork } from '../../../shared/application/unit-of-work';
import { AddPartToOrderUseCase } from './add-part-to-order.use-case';
import { WorkOrderRepository } from '../domain/work-order.repository';
import { InventoryRepository } from '../../inventory/domain/inventory.repository';
import { OrderPartsRepository } from '../domain/order-parts.repository';
import { WorkOrder, WorkOrderStatus } from '../domain/work-order.entity';
import { UserRole } from '../../../shared/domain/user-role';
import { InventoryItem } from '../../inventory/domain/inventory-item.entity';

describe('AddPartToOrderUseCase', () => {
  let useCase: AddPartToOrderUseCase;
  let orderRepository: jest.Mocked<WorkOrderRepository>;
  let inventoryRepository: jest.Mocked<InventoryRepository>;
  let orderPartsRepository: jest.Mocked<OrderPartsRepository>;

  beforeEach(async () => {
    // 1. Mocks con TUS métodos reales
    const mockOrderPartsRepo = {
      addPart: jest.fn(),
      findByOrderId: jest.fn(),
      removePart: jest.fn(),
      sumTotalByOrderId: jest.fn(),
    };

    const mockWorkOrderRepo = {
      findByIdForUpdate: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      saveHistory: jest.fn(),
    };
    const mockInventoryRepo = {
      save: jest.fn(),
      findByIdForUpdate: jest.fn(),
      update: jest.fn(),
    };
    const mockUnitOfWork: UnitOfWork = { run: (work) => work() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AddPartToOrderUseCase,
        { provide: UnitOfWork, useValue: mockUnitOfWork },
        { provide: WorkOrderRepository, useValue: mockWorkOrderRepo },
        { provide: InventoryRepository, useValue: mockInventoryRepo },
        { provide: OrderPartsRepository, useValue: mockOrderPartsRepo },
      ],
    }).compile();

    useCase = module.get<AddPartToOrderUseCase>(AddPartToOrderUseCase);
    orderRepository = module.get(WorkOrderRepository);
    inventoryRepository = module.get(InventoryRepository);
    orderPartsRepository = module.get(OrderPartsRepository);
  });

  it('debería agregar una parte exitosamente usando addPart', async () => {
    const orderId = 'order-123';
    const sku = 'RAM-16GB';

    // 1. Asegúrate de que el ITEM tenga unitPrice (para evitar el NaN)
    const mockItem = new InventoryItem({
      sku,
      nameKey: 'RAM',
      stock: 10,
      unitPrice: 50, // 👈 Importante
      minStockAlert: 2,
    });

    const mockOrder = new WorkOrder({
      id: orderId,
      status: WorkOrderStatus.REPAIRING,
      technicianId: 'tecnico-1',
      clientId: 'c1',
      equipmentType: 'PC',
      brand: 'Dell',
      model: 'XPS 15',
      laborCost: 100,
      reportedFailure: 'Memory issue',
      totalAmount: 100, // Inicializado con el costo de mano de obra
    });

    orderRepository.findByIdForUpdate.mockResolvedValue(mockOrder);
    inventoryRepository.findByIdForUpdate.mockResolvedValue(mockItem);

    // 🎯 ACÁ ESTÁ EL FIX: Decile al mock que devuelva un número (ej: 50)
    orderPartsRepository.sumTotalByOrderId.mockResolvedValue(50);

    orderPartsRepository.addPart.mockResolvedValue(undefined);
    orderRepository.update.mockResolvedValue(undefined);

    // 2. EJECUCIÓN
    await useCase.execute({
      orderId,
      partId: sku,
      quantity: 1,
      actor: { userId: 'tecnico-1', role: UserRole.TECH },
    });

    // 3. VERIFICACIÓN
    // Si laborCost era 100 y el mock de sumTotalByOrderId devolvió 50
    expect(mockOrder.totalAmount).toBe(150);
  });
});
