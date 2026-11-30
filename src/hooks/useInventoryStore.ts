import { useCallback, useEffect, useState } from 'react';
import { INITIAL_INVENTORY_ITEMS } from '../data/initialInventory';
import {
  InventoryAnnouncement,
  InventoryItem,
  InventoryRestriction,
} from '../types/inventory';
import { formatTimeStamp } from '../utils/formatters';

const INVENTORY_STORAGE_KEY = 'inventory_items_state_v1';
const ANNOUNCEMENTS_STORAGE_KEY = 'inventory_announcements_v1';

function loadInventory(): InventoryItem[] {
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as InventoryItem[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_INVENTORY_ITEMS;
}

function loadAnnouncements(): InventoryAnnouncement[] {
  try {
    const raw = localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as InventoryAnnouncement[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export interface InlineInventoryUpdateInput {
  price?: number;
  commission?: number;
  totalWeight?: number;
  salesPriority?: number;
}

export function useInventoryStore() {
  const [items, setItems] = useState<InventoryItem[]>(loadInventory);
  const [announcements, setAnnouncements] =
    useState<InventoryAnnouncement[]>(loadAnnouncements);

  useEffect(() => {
    try {
      localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ANNOUNCEMENTS_STORAGE_KEY,
        JSON.stringify(announcements)
      );
    } catch {
      // ignore quota errors
    }
  }, [announcements]);

  const updateItemInline = useCallback(
    (itemId: string, patch: InlineInventoryUpdateInput, actor = 'امیر مرادصالح') => {
      const ts = formatTimeStamp();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const nextPrice =
            patch.price !== undefined && Number.isFinite(patch.price) && patch.price >= 0
              ? Math.round(patch.price)
              : item.price;
          const nextCommission =
            patch.commission !== undefined &&
            Number.isFinite(patch.commission) &&
            patch.commission >= 0
              ? Math.round(patch.commission)
              : item.commission;
          const nextWeight =
            patch.totalWeight !== undefined &&
            Number.isFinite(patch.totalWeight) &&
            patch.totalWeight >= 0
              ? Number(patch.totalWeight.toFixed(2))
              : item.totalWeight;
          const nextPriority =
            patch.salesPriority !== undefined &&
            Number.isFinite(patch.salesPriority) &&
            patch.salesPriority >= 0
              ? Number(patch.salesPriority.toFixed(2))
              : item.salesPriority;

          const changes: string[] = [];
          if (nextPrice !== item.price) changes.push('قیمت');
          if (nextCommission !== item.commission) changes.push('کمیسیون');
          if (nextWeight !== item.totalWeight) changes.push('وزن کل');
          if (nextPriority !== item.salesPriority) changes.push('الویت فروش');

          if (changes.length === 0) return item;

          return {
            ...item,
            price: nextPrice,
            commission: nextCommission,
            totalWeight: nextWeight,
            salesPriority: nextPriority,
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'edit',
                timestamp: ts,
                actor,
                previousWeight: item.totalWeight,
                newWeight: nextWeight,
                deltaWeight: Number((nextWeight - item.totalWeight).toFixed(2)),
                previousPrice: item.price,
                newPrice: nextPrice,
                note: `ویرایش مستقیم (${changes.join('، ')})`,
              },
              ...item.history,
            ],
          };
        })
      );
    },
    []
  );

  const chargeItemStock = useCallback(
    (itemId: string, addWeightKg: number, note: string, actor = 'امیر مرادصالح') => {
      if (!Number.isFinite(addWeightKg) || addWeightKg <= 0) return;
      const ts = formatTimeStamp();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const nextWeight = Number((item.totalWeight + addWeightKg).toFixed(2));
          return {
            ...item,
            totalWeight: nextWeight,
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'charge',
                timestamp: ts,
                actor,
                previousWeight: item.totalWeight,
                newWeight: nextWeight,
                deltaWeight: Number(addWeightKg.toFixed(2)),
                note: note.trim() || 'شارژ موجودی انبار',
              },
              ...item.history,
            ],
          };
        })
      );
    },
    []
  );

  const calibrateItemStock = useCallback(
    (itemId: string, exactWeightKg: number, note: string, actor = 'امیر مرادصالح') => {
      if (!Number.isFinite(exactWeightKg) || exactWeightKg < 0) return;
      const ts = formatTimeStamp();
      const cleaned = Number(exactWeightKg.toFixed(2));
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            totalWeight: cleaned,
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'calibrate',
                timestamp: ts,
                actor,
                previousWeight: item.totalWeight,
                newWeight: cleaned,
                deltaWeight: Number((cleaned - item.totalWeight).toFixed(2)),
                note: note.trim() || 'کالیبره و اصلاح وزن واقعی سردخانه',
              },
              ...item.history,
            ],
          };
        })
      );
    },
    []
  );

  const updateItemRestriction = useCallback(
    (
      itemId: string,
      restriction: InventoryRestriction | undefined,
      actor = 'امیر مرادصالح'
    ) => {
      const ts = formatTimeStamp();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const hasAny =
            restriction &&
            (restriction.minOrderKg !== undefined ||
              restriction.maxOrderKg !== undefined ||
              restriction.lowStockThresholdKg !== undefined ||
              Boolean(restriction.note?.trim()));

          const summaryParts: string[] = [];
          if (restriction?.minOrderKg !== undefined) {
            summaryParts.push(`حداقل ${restriction.minOrderKg} کیلو`);
          }
          if (restriction?.maxOrderKg !== undefined) {
            summaryParts.push(`حداکثر ${restriction.maxOrderKg} کیلو`);
          }
          if (restriction?.note?.trim()) {
            summaryParts.push(restriction.note.trim());
          }

          return {
            ...item,
            restriction: hasAny ? restriction : undefined,
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'restriction',
                timestamp: ts,
                actor,
                note: hasAny
                  ? `ثبت محدودیت فروش: ${summaryParts.join(' · ')}`
                  : 'حذف محدودیت فروش کالا',
              },
              ...item.history,
            ],
          };
        })
      );
    },
    []
  );

  const zeroAllWarehouseStock = useCallback((actor = 'امیر مرادصالح') => {
    const ts = formatTimeStamp();
    setItems((prev) =>
      prev.map((item) => {
        if (item.totalWeight === 0 && item.salesPriority === 0) return item;
        return {
          ...item,
          totalWeight: 0,
          salesPriority: 0,
          updatedAt: ts,
          history: [
            {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'reset',
              timestamp: ts,
              actor,
              previousWeight: item.totalWeight,
              newWeight: 0,
              deltaWeight: Number((-item.totalWeight).toFixed(2)),
              note: 'ریست کامل موجودی انبار (صفر شدن وزن کل)',
            },
            ...item.history,
          ],
        };
      })
    );
  }, []);

  const addAnnouncement = useCallback(
    (
      title: string,
      message: string,
      severity: 'info' | 'warning' | 'danger' = 'warning',
      createdBy = 'امیر مرادصالح'
    ) => {
      const entry: InventoryAnnouncement = {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        message: message.trim(),
        severity,
        createdAt: formatTimeStamp(),
        createdBy,
      };
      setAnnouncements((prev) => [entry, ...prev].slice(0, 20));
      return entry;
    },
    []
  );

  const dismissAnnouncement = useCallback((id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const resetInventoryDemoData = useCallback(() => {
    setItems(INITIAL_INVENTORY_ITEMS);
    setAnnouncements([]);
    try {
      localStorage.removeItem(INVENTORY_STORAGE_KEY);
      localStorage.removeItem(ANNOUNCEMENTS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    items,
    announcements,
    updateItemInline,
    chargeItemStock,
    calibrateItemStock,
    updateItemRestriction,
    zeroAllWarehouseStock,
    addAnnouncement,
    dismissAnnouncement,
    resetInventoryDemoData,
  };
}
