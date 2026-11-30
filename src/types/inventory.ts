export type InventoryHistoryType =
  | 'edit'
  | 'charge'
  | 'calibrate'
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

export interface InventoryItem {
  id: string;
  group: string;
  categories: string[];
  name: string;
  price: number; // Rial per kg
  commission: number; // Rial per kg
  totalWeight: number; // kg available in warehouse
  salesPriority: number; // kg / priority allocation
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
