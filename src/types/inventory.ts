export type SalesPriorityLevel = 1 | 2 | 3;

export type WeightAllocationSource = 'separate' | 'from_stock';

export type InventoryProductType = 'normal' | 'combo' | 'aggregate';

export type InventoryHistoryType =
  | 'edit'
  | 'charge'
  | 'calibrate'
  | 'priority'
  | 'emergency_sale'
  | 'freeze_transfer'
  | 'restriction'
  | 'reset';

export interface InventoryHistoryEntry {
  id: string;
  type: InventoryHistoryType;
  timestamp: string;
  actor: string;
  previousWeight?: number;
  newWeight?: number;
  deltaWeight?: number;
  previousPrice?: number;
  newPrice?: number;
  note: string;
}

export interface InventoryRestriction {
  minOrderKg?: number;
  maxOrderKg?: number;
  lowStockThresholdKg?: number;
  note?: string;
}

export interface EmergencySaleLogEntry {
  id: string;
  salesRepName: string;
  productName: string;
  weightKg: number;
  timestamp: string;
}

export interface EmergencySaleConfig {
  active: boolean;
  weightKg: number;
  specialPrice?: number;
  note?: string;
  createdAt: string;
  salesLog?: EmergencySaleLogEntry[];
}

export interface InventoryItem {
  id: string;
  group: string;
  categories: string[];
  name: string;
  price: number; // Rial per kg
  commission: number; // Rial per kg
  totalWeight: number; // kg available in warehouse
  overheadPercent?: number; // درصد سرشاخه
  deductionDayLimit?: number; // حد روز کسر
  chargeDayLimit?: number; // حد روز شارژ
  description?: string; // توضیحات
  productType?: InventoryProductType; // عادی | ترکیبی | تجمیعی
  isVisible?: boolean; // نمایش
  visibleForSellers?: boolean; // نمایش برای فروشندگان
  visibleForProduction?: boolean; // نمایش برای تولید
  displayOrder?: number; // ترتیب نمایش
  salesPriority: number; // independent sales priority weight in kg (separate from totalWeight)
  salesPriorityLevel?: SalesPriorityLevel | null; // 1 | 2 | 3 priority rank
  emergencySale?: EmergencySaleConfig | null; // emergency sale configuration per product
  hasFrozen?: boolean; // whether this product also has a frozen variant available
  isFrozenVariant?: boolean; // true for auto-created "X منجمد" companion products
  parentItemId?: string; // id of the fresh source product for a frozen variant
  restriction?: InventoryRestriction;
  history: InventoryHistoryEntry[];
  updatedAt?: string;
}

export interface InventoryAnnouncement {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'danger';
  createdAt: string;
  createdBy: string;
}
