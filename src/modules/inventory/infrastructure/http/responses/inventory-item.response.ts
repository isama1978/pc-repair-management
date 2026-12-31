import { InventoryItem } from '../../../domain/inventory-item.entity';

export const toInventoryItemResponse = (item: InventoryItem) => ({
  id: item.id,
  sku: item.sku,
  nameKey: item.nameKey,
  category: item.category ?? null,
  stock: item.stock,
  unitPrice: item.unitPrice,
  minStockAlert: item.minStockAlert,
  isLowStock: item.isLowStock(),
  isActive: item.isActive,
  updatedAt: item.updatedAt,
});
