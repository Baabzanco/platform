import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_INVENTORY_ITEMS } from '../data/initialInventory';
import {
  EmergencySaleLogEntry,
  InventoryAnnouncement,
  InventoryItem,
  InventoryProductType,
  InventoryRestriction,
  SalesPriorityLevel,
  WeightAllocationSource,
} from '../types/inventory';
import { formatTimeStamp } from '../utils/formatters';

const INVENTORY_STORAGE_KEY = 'inventory_items_state_v1';
const ANNOUNCEMENTS_STORAGE_KEY = 'inventory_announcements_v1';

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function buildFrozenVariantItem(
  parent: InventoryItem,
  ts: string,
  actor = 'امیر مرادصالح'
): InventoryItem {
  const frozenGroup = parent.group.includes('تازه')
    ? parent.group.replace('تازه', 'منجمد')
    : `منجمد/ ${parent.group}`;

  return {
    id: `${parent.id}-frozen`,
    group: frozenGroup,
    categories: [...parent.categories],
    name: `${parent.name} منجمد`,
    price: parent.price,
    commission: parent.commission,
    totalWeight: 0,
    salesPriority: 0,
    salesPriorityLevel: null,
    emergencySale: null,
    hasFrozen: false,
    isFrozenVariant: true,
    parentItemId: parent.id,
    updatedAt: ts,
    history: [
      {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'edit',
        timestamp: ts,
        actor,
        previousWeight: 0,
        newWeight: 0,
        deltaWeight: 0,
        note: `ایجاد محصول منجمد از «${parent.name}»`,
      },
    ],
  };
}

function reconcileFrozenVariants(list: InventoryItem[]): InventoryItem[] {
  const existingIds = new Set(list.map((i) => i.id));
  const existingParentIds = new Set(
    list.filter((i) => i.isFrozenVariant && i.parentItemId).map((i) => i.parentItemId!)
  );
  const result: InventoryItem[] = [];
  const ts = formatTimeStamp();

  for (const item of list) {
    result.push(item);
    if (
      item.hasFrozen &&
      !item.isFrozenVariant &&
      !existingParentIds.has(item.id) &&
      !existingIds.has(`${item.id}-frozen`)
    ) {
      const frozenItem = buildFrozenVariantItem(item, item.updatedAt ?? ts);
      existingIds.add(frozenItem.id);
      existingParentIds.add(item.id);
      result.push(frozenItem);
    }
  }
  return result;
}

function loadInventory(): InventoryItem[] {
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return reconcileFrozenVariants(parsed as InventoryItem[]);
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
  name?: string;
  group?: string;
  price?: number;
  commission?: number;
  totalWeight?: number;
  salesPriority?: number;
  overheadPercent?: number;
  deductionDayLimit?: number;
  chargeDayLimit?: number;
  description?: string;
  productType?: InventoryProductType;
  isVisible?: boolean;
  visibleForSellers?: boolean;
  visibleForProduction?: boolean;
  displayOrder?: number;
}

export interface EmergencySaleInput {
  weightKg: number;
  specialPrice?: number;
  note?: string;
  weightSource?: WeightAllocationSource;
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
      setItems((prev) => {
        const target = prev.find((i) => i.id === itemId);
        if (!target) return prev;
        const oldName = target.name;
        const nextNameForSync =
          patch.name !== undefined && patch.name.trim() !== ''
            ? patch.name.trim()
            : target.name;

        return prev.map((item) => {
          if (item.id === itemId) {
            const nextName = nextNameForSync;
            const nextGroup =
              patch.group !== undefined && patch.group.trim() !== ''
                ? patch.group.trim()
                : item.group;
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
            const nextOverheadPercent =
              patch.overheadPercent !== undefined &&
              Number.isFinite(patch.overheadPercent) &&
              patch.overheadPercent >= 0
                ? Number(patch.overheadPercent.toFixed(2))
                : (item.overheadPercent ?? 70);
            const nextDeductionDayLimit =
              patch.deductionDayLimit !== undefined &&
              Number.isFinite(patch.deductionDayLimit) &&
              patch.deductionDayLimit >= 0
                ? Math.round(patch.deductionDayLimit)
                : (item.deductionDayLimit ?? 2);
            const nextChargeDayLimit =
              patch.chargeDayLimit !== undefined &&
              Number.isFinite(patch.chargeDayLimit) &&
              patch.chargeDayLimit >= 0
                ? Math.round(patch.chargeDayLimit)
                : (item.chargeDayLimit ?? 0);
            const nextDescription =
              patch.description !== undefined
                ? patch.description.trim()
                : (item.description ?? '');
            const nextProductType: InventoryProductType =
              patch.productType ?? item.productType ?? 'normal';
            const nextIsVisible =
              patch.isVisible !== undefined
                ? patch.isVisible
                : (item.isVisible ?? true);
            const nextVisibleForSellers =
              patch.visibleForSellers !== undefined
                ? patch.visibleForSellers
                : (item.visibleForSellers ?? true);
            const nextVisibleForProduction =
              patch.visibleForProduction !== undefined
                ? patch.visibleForProduction
                : (item.visibleForProduction ?? true);
            const nextDisplayOrder =
              patch.displayOrder !== undefined &&
              Number.isFinite(patch.displayOrder)
                ? Math.round(patch.displayOrder)
                : (item.displayOrder ?? 0);

            const changes: string[] = [];
            if (nextName !== item.name) changes.push('عنوان محصول');
            if (nextGroup !== item.group) changes.push('گروه محصول');
            if (nextPrice !== item.price) changes.push('قیمت');
            if (nextCommission !== item.commission) changes.push('کمیسیون');
            if (nextWeight !== item.totalWeight) changes.push('موجودی');
            if (nextPriority !== item.salesPriority) changes.push('اولویت فروش');
            if (
              patch.overheadPercent !== undefined &&
              nextOverheadPercent !== (item.overheadPercent ?? 70)
            ) {
              changes.push('درصد سرشاخه');
            }
            if (
              patch.deductionDayLimit !== undefined &&
              nextDeductionDayLimit !== (item.deductionDayLimit ?? 2)
            ) {
              changes.push('حد روز کسر');
            }
            if (
              patch.chargeDayLimit !== undefined &&
              nextChargeDayLimit !== (item.chargeDayLimit ?? 0)
            ) {
              changes.push('حد روز شارژ');
            }
            if (
              patch.description !== undefined &&
              nextDescription !== (item.description ?? '')
            ) {
              changes.push('توضیحات');
            }
            if (
              patch.productType !== undefined &&
              nextProductType !== (item.productType ?? 'normal')
            ) {
              changes.push('نوع محصول');
            }
            if (
              (patch.isVisible !== undefined &&
                nextIsVisible !== (item.isVisible ?? true)) ||
              (patch.visibleForSellers !== undefined &&
                nextVisibleForSellers !== (item.visibleForSellers ?? true)) ||
              (patch.visibleForProduction !== undefined &&
                nextVisibleForProduction !== (item.visibleForProduction ?? true))
            ) {
              changes.push('تنظیمات نمایش');
            }
            if (
              patch.displayOrder !== undefined &&
              nextDisplayOrder !== (item.displayOrder ?? 0)
            ) {
              changes.push('ترتیب نمایش');
            }

            if (changes.length === 0) return item;

            return {
              ...item,
              name: nextName,
              group: nextGroup,
              price: nextPrice,
              commission: nextCommission,
              totalWeight: nextWeight,
              salesPriority: nextPriority,
              overheadPercent: nextOverheadPercent,
              deductionDayLimit: nextDeductionDayLimit,
              chargeDayLimit: nextChargeDayLimit,
              description: nextDescription,
              productType: nextProductType,
              isVisible: nextIsVisible,
              visibleForSellers: nextVisibleForSellers,
              visibleForProduction: nextVisibleForProduction,
              displayOrder: nextDisplayOrder,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'edit',
                  timestamp: ts,
                  actor,
                  previousWeight:
                    nextWeight !== item.totalWeight ? item.totalWeight : undefined,
                  newWeight: nextWeight !== item.totalWeight ? nextWeight : undefined,
                  deltaWeight:
                    nextWeight !== item.totalWeight
                      ? Number((nextWeight - item.totalWeight).toFixed(2))
                      : undefined,
                  previousPrice: item.price,
                  newPrice: nextPrice,
                  note: `ویرایش کالا (${changes.join('، ')})`,
                },
                ...item.history,
              ],
            };
          }

          if (
            item.isFrozenVariant &&
            item.parentItemId === itemId &&
            nextNameForSync !== oldName &&
            item.name === `${oldName} منجمد`
          ) {
            return {
              ...item,
              name: `${nextNameForSync} منجمد`,
              updatedAt: ts,
            };
          }

          return item;
        });
      });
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

  const toggleItemFrozen = useCallback(
    (itemId: string, hasFrozen: boolean, actor = 'امیر مرادصالح') => {
      const ts = formatTimeStamp();
      setItems((prev) => {
        const target = prev.find((i) => i.id === itemId);
        if (!target || target.isFrozenVariant) return prev;

        const frozenSibling = prev.find(
          (i) => i.parentItemId === itemId || i.id === `${itemId}-frozen`
        );

        if (hasFrozen) {
          if (Boolean(target.hasFrozen) && frozenSibling) return prev;
          const nextList: InventoryItem[] = [];
          for (const item of prev) {
            if (item.id !== itemId) {
              nextList.push(item);
              continue;
            }
            const updatedParent: InventoryItem = {
              ...item,
              hasFrozen: true,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'edit',
                  timestamp: ts,
                  actor,
                  note: `فعال‌سازی وضعیت منجمد و ایجاد محصول «${item.name} منجمد»`,
                },
                ...item.history,
              ],
            };
            nextList.push(updatedParent);
            if (!frozenSibling) {
              nextList.push(buildFrozenVariantItem(updatedParent, ts, actor));
            }
          }
          return nextList;
        }

        // Turning off frozen: protect existing frozen stock (> 0 kg)
        if (frozenSibling && frozenSibling.totalWeight > 0) {
          return prev;
        }

        return prev
          .filter(
            (item) =>
              !(item.isFrozenVariant && (item.parentItemId === itemId || item.id === `${itemId}-frozen`))
          )
          .map((item) => {
            if (item.id !== itemId) return item;
            return {
              ...item,
              hasFrozen: false,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'edit',
                  timestamp: ts,
                  actor,
                  note: 'غیرفعال‌سازی وضعیت منجمد و حذف محصول منجمد بدون موجودی',
                },
                ...item.history,
              ],
            };
          });
      });
    },
    []
  );

  const convertFreshToFrozen = useCallback(
    (
      sourceItemId: string,
      transferWeightKg: number,
      note = '',
      actor = 'امیر مرادصالح'
    ) => {
      if (!Number.isFinite(transferWeightKg) || transferWeightKg <= 0) return;
      const ts = formatTimeStamp();
      const cleanedTransfer = Number(transferWeightKg.toFixed(2));
      const trimmedNote = note.trim();

      setItems((prev) => {
        const source = prev.find((i) => i.id === sourceItemId);
        if (!source || source.isFrozenVariant) return prev;
        if (cleanedTransfer > source.totalWeight + 0.0001) return prev;

        const nextSourceWeight = Math.max(
          0,
          Number((source.totalWeight - cleanedTransfer).toFixed(2))
        );
        const existingFrozen = prev.find(
          (i) => i.parentItemId === sourceItemId || i.id === `${sourceItemId}-frozen`
        );
        const frozenId = existingFrozen?.id ?? `${sourceItemId}-frozen`;
        const frozenName = existingFrozen?.name ?? `${source.name} منجمد`;

        const nextList: InventoryItem[] = [];
        for (const item of prev) {
          if (item.id === sourceItemId) {
            const updatedSource: InventoryItem = {
              ...item,
              hasFrozen: true,
              totalWeight: nextSourceWeight,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'freeze_transfer',
                  timestamp: ts,
                  actor,
                  previousWeight: item.totalWeight,
                  newWeight: nextSourceWeight,
                  deltaWeight: Number((-cleanedTransfer).toFixed(2)),
                  note: trimmedNote
                    ? `تبدیل ${cleanedTransfer} کیلو به «${frozenName}» — ${trimmedNote}`
                    : `تبدیل ${cleanedTransfer} کیلو به «${frozenName}»`,
                },
                ...item.history,
              ],
            };
            nextList.push(updatedSource);

            if (!existingFrozen) {
              const createdFrozen = buildFrozenVariantItem(updatedSource, ts, actor);
              nextList.push({
                ...createdFrozen,
                totalWeight: cleanedTransfer,
                history: [
                  {
                    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    type: 'freeze_transfer',
                    timestamp: ts,
                    actor,
                    previousWeight: 0,
                    newWeight: cleanedTransfer,
                    deltaWeight: cleanedTransfer,
                    note: trimmedNote
                      ? `دریافت ${cleanedTransfer} کیلو از تبدیل «${source.name}» به منجمد — ${trimmedNote}`
                      : `دریافت ${cleanedTransfer} کیلو از تبدیل «${source.name}» به منجمد`,
                  },
                  ...createdFrozen.history,
                ],
              });
            }
            continue;
          }

          if (existingFrozen && item.id === frozenId) {
            const nextFrozenWeight = Number(
              (item.totalWeight + cleanedTransfer).toFixed(2)
            );
            nextList.push({
              ...item,
              totalWeight: nextFrozenWeight,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'freeze_transfer',
                  timestamp: ts,
                  actor,
                  previousWeight: item.totalWeight,
                  newWeight: nextFrozenWeight,
                  deltaWeight: cleanedTransfer,
                  note: trimmedNote
                    ? `دریافت ${cleanedTransfer} کیلو از تبدیل «${source.name}» به منجمد — ${trimmedNote}`
                    : `دریافت ${cleanedTransfer} کیلو از تبدیل «${source.name}» به منجمد`,
                },
                ...item.history,
              ],
            });
            continue;
          }

          nextList.push(item);
        }

        return nextList;
      });
    },
    []
  );

  const updateItemSalesPriority = useCallback(
    (
      itemId: string,
      level: SalesPriorityLevel | null,
      weightKg: number,
      note = '',
      weightSource: WeightAllocationSource = 'separate',
      actor = 'امیر مرادصالح'
    ) => {
      if (level !== null && (!Number.isFinite(weightKg) || weightKg < 0)) return;
      const ts = formatTimeStamp();
      const cleanedWeight =
        level === null ? 0 : Number(Math.max(0, weightKg).toFixed(2));
      const trimmedNote = note.trim();

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          if (level === null) {
            return {
              ...item,
              salesPriorityLevel: null,
              salesPriority: 0,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'priority',
                  timestamp: ts,
                  actor,
                  note: trimmedNote
                    ? `حذف اولویت فروش — ${trimmedNote}`
                    : 'حذف اولویت فروش',
                },
                ...item.history,
              ],
            };
          }

          if (weightSource === 'from_stock') {
            if (cleanedWeight <= 0 || cleanedWeight > item.totalWeight) {
              return item;
            }
            const nextTotalWeight = Number(
              Math.max(0, item.totalWeight - cleanedWeight).toFixed(2)
            );
            const nextPriorityWeight = Number(
              (item.salesPriority + cleanedWeight).toFixed(2)
            );
            const levelText = `ثبت اولویت فروش سطح ${level} — کسر ${cleanedWeight} کیلو از موجودی انبار و افزودن به اولویت فروش (مجموع اولویت: ${nextPriorityWeight} کیلو)`;
            return {
              ...item,
              totalWeight: nextTotalWeight,
              salesPriorityLevel: level,
              salesPriority: nextPriorityWeight,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'priority',
                  timestamp: ts,
                  actor,
                  previousWeight: item.totalWeight,
                  newWeight: nextTotalWeight,
                  deltaWeight: Number((-cleanedWeight).toFixed(2)),
                  note: trimmedNote ? `${levelText} — ${trimmedNote}` : levelText,
                },
                ...item.history,
              ],
            };
          }

          const levelText = `ثبت اولویت فروش سطح ${level} با وزن مستقل ${cleanedWeight} کیلو`;
          return {
            ...item,
            salesPriorityLevel: level,
            salesPriority: cleanedWeight,
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'priority',
                timestamp: ts,
                actor,
                note: trimmedNote ? `${levelText} — ${trimmedNote}` : levelText,
              },
              ...item.history,
            ],
          };
        })
      );
    },
    []
  );

  const updateItemEmergencySale = useCallback(
    (
      itemId: string,
      input: EmergencySaleInput | null,
      actor = 'امیر مرادصالح'
    ) => {
      const ts = formatTimeStamp();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          if (input === null) {
            if (!item.emergencySale?.active) return item;
            return {
              ...item,
              emergencySale: null,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'emergency_sale',
                  timestamp: ts,
                  actor,
                  note: 'لغو فروش اورژانسی کالا',
                },
                ...item.history,
              ],
            };
          }

          if (!Number.isFinite(input.weightKg) || input.weightKg <= 0) {
            if (!item.emergencySale?.active) return item;
            return {
              ...item,
              emergencySale: null,
              updatedAt: ts,
              history: [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  type: 'emergency_sale',
                  timestamp: ts,
                  actor,
                  note: 'لغو فروش اورژانسی کالا (اتمام وزن)',
                },
                ...item.history,
              ],
            };
          }

          const weightSource = input.weightSource ?? 'separate';
          const cleanedWeight = Number(Math.max(0, input.weightKg).toFixed(2));
          if (weightSource === 'from_stock' && cleanedWeight > item.totalWeight) {
            return item;
          }

          const cleanedPrice =
            input.specialPrice !== undefined &&
            Number.isFinite(input.specialPrice) &&
            input.specialPrice > 0
              ? Math.round(input.specialPrice)
              : undefined;
          const trimmedNote = input.note?.trim() || undefined;
          const preservedSalesLog = item.emergencySale?.active
            ? item.emergencySale.salesLog ?? []
            : [];

          const existingEmergencyWeight = item.emergencySale?.active
            ? item.emergencySale.weightKg
            : 0;
          const nextEmergencyWeight =
            weightSource === 'from_stock'
              ? Number((existingEmergencyWeight + cleanedWeight).toFixed(2))
              : cleanedWeight;
          const nextTotalWeight =
            weightSource === 'from_stock'
              ? Number(Math.max(0, item.totalWeight - cleanedWeight).toFixed(2))
              : item.totalWeight;

          const parts: string[] =
            weightSource === 'from_stock'
              ? [
                  `ثبت فروش اورژانسی — کسر ${cleanedWeight} کیلو از موجودی انبار و افزودن به فروش اورژانسی (مجموع: ${nextEmergencyWeight} کیلو)`,
                ]
              : [`ثبت فروش اورژانسی (${nextEmergencyWeight} کیلو — جدا از موجودی)`];
          if (cleanedPrice !== undefined) {
            parts.push(`قیمت ویژه ${cleanedPrice.toLocaleString('fa-IR')} ریال`);
          }
          if (trimmedNote) {
            parts.push(trimmedNote);
          }

          return {
            ...item,
            totalWeight: nextTotalWeight,
            emergencySale: {
              active: true,
              weightKg: nextEmergencyWeight,
              specialPrice: cleanedPrice,
              note: trimmedNote,
              createdAt: item.emergencySale?.active
                ? item.emergencySale.createdAt
                : ts,
              salesLog: preservedSalesLog,
            },
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'emergency_sale',
                timestamp: ts,
                actor,
                ...(weightSource === 'from_stock'
                  ? {
                      previousWeight: item.totalWeight,
                      newWeight: nextTotalWeight,
                      deltaWeight: Number((-cleanedWeight).toFixed(2)),
                    }
                  : {}),
                note: parts.join(' — '),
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
        if (item.totalWeight === 0) return item;
        return {
          ...item,
          totalWeight: 0,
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

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const recordEmergencyProductSales = useCallback(
    (
      soldItems: Array<{ productName: string; weightKg: number }>,
      salesRepName: string
    ): string[] => {
      if (soldItems.length === 0) return [];
      const rep = salesRepName.trim() || 'امیر مرادصالح';
      const ts = formatTimeStamp();

      const soldByNormalizedName = new Map<string, number>();
      for (const s of soldItems) {
        if (!Number.isFinite(s.weightKg) || s.weightKg <= 0) continue;
        const key = normalizePersian(s.productName);
        if (!key) continue;
        soldByNormalizedName.set(
          key,
          Number(((soldByNormalizedName.get(key) ?? 0) + s.weightKg).toFixed(2))
        );
      }

      if (soldByNormalizedName.size === 0) return [];

      const exhaustedNames: string[] = [];
      for (const item of itemsRef.current) {
        if (!item.emergencySale?.active || item.emergencySale.weightKg <= 0) {
          continue;
        }
        const soldWeight = soldByNormalizedName.get(normalizePersian(item.name));
        if (!soldWeight || soldWeight <= 0) continue;
        if (item.emergencySale.weightKg - soldWeight <= 0) {
          exhaustedNames.push(item.name);
        }
      }

      setItems((prev) =>
        prev.map((item) => {
          if (!item.emergencySale?.active || item.emergencySale.weightKg <= 0) {
            return item;
          }
          const soldWeight = soldByNormalizedName.get(normalizePersian(item.name));
          if (!soldWeight || soldWeight <= 0) return item;

          const currentRemaining = item.emergencySale.weightKg;
          const nextRemaining = Number((currentRemaining - soldWeight).toFixed(2));
          const isExhausted = nextRemaining <= 0;

          const saleEntry: EmergencySaleLogEntry = {
            id: `esale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            salesRepName: rep,
            productName: item.name,
            weightKg: Number(soldWeight.toFixed(2)),
            timestamp: ts,
          };

          const existingLog = item.emergencySale.salesLog ?? [];

          return {
            ...item,
            emergencySale: isExhausted
              ? null
              : {
                  ...item.emergencySale,
                  weightKg: nextRemaining,
                  salesLog: [saleEntry, ...existingLog],
                },
            updatedAt: ts,
            history: [
              {
                id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: 'emergency_sale',
                timestamp: ts,
                actor: rep,
                deltaWeight: Number((-Math.min(currentRemaining, soldWeight)).toFixed(2)),
                note: isExhausted
                  ? `فروش اورژانسی توسط ${rep} (${soldWeight} کیلو) — اتمام سهمیه فروش اورژانسی`
                  : `فروش اورژانسی توسط ${rep} (${soldWeight} کیلو · باقیمانده ${nextRemaining} کیلو)`,
              },
              ...item.history,
            ],
          };
        })
      );

      return exhaustedNames;
    },
    []
  );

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
    toggleItemFrozen,
    convertFreshToFrozen,
    updateItemSalesPriority,
    updateItemEmergencySale,
    recordEmergencyProductSales,
    updateItemRestriction,
    zeroAllWarehouseStock,
    addAnnouncement,
    dismissAnnouncement,
    resetInventoryDemoData,
  };
}
