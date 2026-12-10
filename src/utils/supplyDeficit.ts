import { InventoryItem } from '../types/inventory';
import { Order } from '../types/order';
import {
  CalendarDayInfo,
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS,
  addJalaliDays,
  formatJalaliKey,
  toPersianDigits,
} from './jalaliCalendar';

export interface SupplyDeficitOrderEntry {
  orderId: string;
  orderCode: string;
  customerName: string;
  deliveryDate: string;
  deliveryDateLabel: string;
  deliverySlot: string;
  committedWeightKg: number;
  notes: string;
}

export interface SupplyDailyDeficitBreakdown {
  dateKey: string;
  weekdayName: string;
  dateLabel: string;
  dayOffset: number;
  dayDemandKg: number;
  /** Sellable stock remaining at the start of this day (clamped to >= 0 for subsequent-day carry-over) */
  openingStockKg: number;
  /** Net deficit generated specifically on this day (always > 0 in filtered views) */
  incrementalDeficitKg: number;
  /** Cumulative projected balance at the end of this day (negative means shortage) */
  projectedBalanceKg: number;
  orders: SupplyDeficitOrderEntry[];
}

export interface ProductSupplyDeficit {
  key: string;
  inventoryItemId?: string;
  productName: string;
  groupName: string;
  isFrozen: boolean;
  isCatalogTracked: boolean;
  /** Current sellable stock in warehouse (totalWeight) */
  currentStockKg: number;
  /** Total upcoming demand across the selected horizon */
  totalUpcomingDemandKg: number;
  /** Projected balance after all upcoming orders = currentStockKg - totalUpcomingDemandKg */
  projectedSellableKg: number;
  /** Pure net shortage to purchase = max(0, -projectedSellableKg) */
  netDeficitKg: number;
  /** Earliest day within the horizon where balance goes negative */
  firstDeficitDateKey: string;
  firstDeficitDateLabel: string;
  firstDeficitDayOffset: number;
  /** Only days that contribute positive incremental deficit (sum === netDeficitKg) */
  dailyDeficits: SupplyDailyDeficitBreakdown[];
  /** All orders within the horizon that include this product */
  contributingOrders: SupplyDeficitOrderEntry[];
}

export interface DailySupplyDeficitSummary {
  dateKey: string;
  weekdayName: string;
  dateLabel: string;
  dayOffset: number;
  totalIncrementalDeficitKg: number;
  products: Array<{
    key: string;
    productName: string;
    groupName: string;
    isFrozen: boolean;
    incrementalDeficitKg: number;
    projectedBalanceKg: number;
    orders: SupplyDeficitOrderEntry[];
  }>;
}

export interface SupplyDeficitReport {
  horizonDays: CalendarDayInfo[];
  deficits: ProductSupplyDeficit[];
  dailySummaries: DailySupplyDeficitSummary[];
  totalDeficitProducts: number;
  totalNetDeficitKg: number;
  earliestDeficitDay: CalendarDayInfo | null;
}

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function isFrozenNameOrGroup(name: string, group: string, isFrozenVariant?: boolean): boolean {
  return (
    Boolean(isFrozenVariant) ||
    normalizePersian(group).includes('منجمد') ||
    normalizePersian(name).includes('منجمد')
  );
}

export function parseJalaliKey(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : 1405,
    month: Number.isFinite(m) ? m : 9,
    day: Number.isFinite(d) ? d : 1,
  };
}

/**
 * Compute Jalali weekday name for a given year/month/day relative to
 * REFERENCE_WEEK_START (1405-08-30 = Saturday, index 0).
 */
function getJalaliWeekdayIndex(targetKey: string): number {
  const ref = { year: 1405, month: 8, day: 30 };
  const refKey = formatJalaliKey(ref);
  if (targetKey === refKey) return 0;

  // Search forward or backward within ±365 days
  const forward = targetKey > refKey;
  for (let i = 1; i <= 730; i++) {
    const delta = forward ? i : -i;
    const candidate = addJalaliDays(ref, delta);
    if (formatJalaliKey(candidate) === targetKey) {
      return ((delta % 7) + 7) % 7;
    }
  }
  return 0;
}

export function buildHorizonDays(
  startDateKey: string,
  daysCount: number
): CalendarDayInfo[] {
  const base = parseJalaliKey(startDateKey);
  const baseWeekdayIdx = getJalaliWeekdayIndex(startDateKey);

  return Array.from({ length: daysCount }, (_, index) => {
    const jalali = addJalaliDays(base, index);
    const weekdayName = PERSIAN_WEEKDAYS[(baseWeekdayIdx + index) % 7];
    return {
      dateKey: formatJalaliKey(jalali),
      weekdayName,
      dateLabel: `${toPersianDigits(jalali.day)} ${PERSIAN_MONTHS[jalali.month - 1]}`,
      jalali,
    };
  });
}

function roundKg(val: number): number {
  return Math.round(val * 100) / 100;
}

export function calculateSupplyDeficits(
  orders: Order[],
  inventoryItems: InventoryItem[],
  startDateKey: string,
  daysCount = 7
): SupplyDeficitReport {
  const horizonDays = buildHorizonDays(startDateKey, daysCount);
  const horizonByKey = new Map(
    horizonDays.map((d, idx) => [d.dateKey, { info: d, offset: idx }])
  );

  // Index inventory items by normalized product name
  const inventoryByNormName = new Map<string, InventoryItem>();
  for (const inv of inventoryItems) {
    inventoryByNormName.set(normalizePersian(inv.name), inv);
  }

  // Group active upcoming demand by normalized product name -> dateKey
  interface Bucket {
    normName: string;
    displayName: string;
    inventoryItem?: InventoryItem;
    demandByDate: Map<
      string,
      {
        demandKg: number;
        orders: SupplyDeficitOrderEntry[];
      }
    >;
  }

  const productBuckets = new Map<string, Bucket>();

  // Seed buckets with any inventory item that already has negative sellable weight
  for (const inv of inventoryItems) {
    if (inv.totalWeight < -0.001) {
      const norm = normalizePersian(inv.name);
      productBuckets.set(norm, {
        normName: norm,
        displayName: inv.name,
        inventoryItem: inv,
        demandByDate: new Map(),
      });
    }
  }

  for (const order of orders) {
    // Only standard active/unfulfilled orders within the horizon window
    if (order.isInPersonSale) continue;
    if (
      order.status === 'rejected' ||
      order.status === 'returned' ||
      order.status === 'delivered'
    ) {
      continue;
    }

    const horizonEntry = horizonByKey.get(order.deliveryDate);
    if (!horizonEntry) continue;

    for (const item of order.items) {
      const committedKg = Math.max(
        0,
        item.revisedWeight ?? item.producedWeight ?? item.requestedWeight
      );
      if (committedKg <= 0.001) continue;

      const norm = normalizePersian(item.productName);
      const matchedInv = inventoryByNormName.get(norm);

      let bucket = productBuckets.get(norm);
      if (!bucket) {
        bucket = {
          normName: norm,
          displayName: matchedInv?.name ?? item.productName.trim(),
          inventoryItem: matchedInv,
          demandByDate: new Map(),
        };
        productBuckets.set(norm, bucket);
      }

      let dateBucket = bucket.demandByDate.get(order.deliveryDate);
      if (!dateBucket) {
        dateBucket = { demandKg: 0, orders: [] };
        bucket.demandByDate.set(order.deliveryDate, dateBucket);
      }

      dateBucket.demandKg = roundKg(dateBucket.demandKg + committedKg);
      dateBucket.orders.push({
        orderId: order.id,
        orderCode: order.code,
        customerName: order.customerName,
        deliveryDate: order.deliveryDate,
        deliveryDateLabel: `${horizonEntry.info.weekdayName} ${horizonEntry.info.dateLabel}`,
        deliverySlot: order.deliverySlot,
        committedWeightKg: roundKg(committedKg),
        notes: order.notes,
      });
    }
  }

  const deficits: ProductSupplyDeficit[] = [];

  for (const bucket of productBuckets.values()) {
    const currentStockKg = roundKg(bucket.inventoryItem?.totalWeight ?? 0);
    let runningBalance = currentStockKg;
    let totalUpcomingDemandKg = 0;

    const dailyDeficits: SupplyDailyDeficitBreakdown[] = [];
    const contributingOrders: SupplyDeficitOrderEntry[] = [];

    for (let dayOffset = 0; dayOffset < horizonDays.length; dayOffset++) {
      const dayInfo = horizonDays[dayOffset];
      const dateEntry = bucket.demandByDate.get(dayInfo.dateKey);
      const dayDemandKg = roundKg(dateEntry?.demandKg ?? 0);

      if (dayDemandKg <= 0 && !(dayOffset === 0 && runningBalance < -0.001)) {
        continue;
      }

      totalUpcomingDemandKg = roundKg(totalUpcomingDemandKg + dayDemandKg);

      const openingBalance = runningBalance;
      const closingBalance = roundKg(openingBalance - dayDemandKg);

      // Incremental deficit added specifically on this day:
      // If opening >= 0 and closing < 0 => deficit is -closing
      // If opening < 0 => entire dayDemandKg is new deficit (plus existing negative on day 0 if already negative)
      let incrementalDeficitKg = 0;
      if (closingBalance < -0.001) {
        if (openingBalance >= 0) {
          incrementalDeficitKg = roundKg(-closingBalance);
        } else {
          incrementalDeficitKg =
            dayOffset === 0
              ? roundKg(-closingBalance)
              : roundKg(dayDemandKg);
        }
      }

      runningBalance = closingBalance;

      if (incrementalDeficitKg > 0.001) {
        const dayOrders = dateEntry?.orders ?? [];
        contributingOrders.push(...dayOrders);
        dailyDeficits.push({
          dateKey: dayInfo.dateKey,
          weekdayName: dayInfo.weekdayName,
          dateLabel: dayInfo.dateLabel,
          dayOffset,
          dayDemandKg,
          openingStockKg: Math.max(0, openingBalance),
          incrementalDeficitKg,
          projectedBalanceKg: closingBalance,
          orders: dayOrders,
        });
      }
    }

    const projectedSellableKg = roundKg(currentStockKg - totalUpcomingDemandKg);
    const netDeficitKg = projectedSellableKg < -0.001 ? roundKg(-projectedSellableKg) : 0;

    // Strictly include ONLY products with net negative sellable balance
    if (netDeficitKg <= 0.001) continue;

    const firstDeficit = dailyDeficits[0];
    const groupName = bucket.inventoryItem?.group ?? 'خارج از فهرست انبار';
    const isFrozen = isFrozenNameOrGroup(
      bucket.displayName,
      groupName,
      bucket.inventoryItem?.isFrozenVariant
    );

    deficits.push({
      key: bucket.normName,
      inventoryItemId: bucket.inventoryItem?.id,
      productName: bucket.displayName,
      groupName,
      isFrozen,
      isCatalogTracked: Boolean(bucket.inventoryItem),
      currentStockKg,
      totalUpcomingDemandKg,
      projectedSellableKg,
      netDeficitKg,
      firstDeficitDateKey: firstDeficit?.dateKey ?? horizonDays[0].dateKey,
      firstDeficitDateLabel: firstDeficit
        ? `${firstDeficit.weekdayName} ${firstDeficit.dateLabel}`
        : `${horizonDays[0].weekdayName} ${horizonDays[0].dateLabel}`,
      firstDeficitDayOffset: firstDeficit?.dayOffset ?? 0,
      dailyDeficits,
      contributingOrders,
    });
  }

  // Sort by earliest deficit day first, then largest net deficit kg
  deficits.sort((a, b) => {
    if (a.firstDeficitDayOffset !== b.firstDeficitDayOffset) {
      return a.firstDeficitDayOffset - b.firstDeficitDayOffset;
    }
    return b.netDeficitKg - a.netDeficitKg;
  });

  // Build day-by-day summary containing ONLY days & products with incremental deficits
  const dailySummaries: DailySupplyDeficitSummary[] = horizonDays
    .map((dayInfo, dayOffset) => {
      const dayProducts: DailySupplyDeficitSummary['products'] = [];
      for (const prod of deficits) {
        const match = prod.dailyDeficits.find((d) => d.dateKey === dayInfo.dateKey);
        if (!match || match.incrementalDeficitKg <= 0.001) continue;
        dayProducts.push({
          key: prod.key,
          productName: prod.productName,
          groupName: prod.groupName,
          isFrozen: prod.isFrozen,
          incrementalDeficitKg: match.incrementalDeficitKg,
          projectedBalanceKg: match.projectedBalanceKg,
          orders: match.orders,
        });
      }
      dayProducts.sort((a, b) => b.incrementalDeficitKg - a.incrementalDeficitKg);
      const totalIncrementalDeficitKg = roundKg(
        dayProducts.reduce((sum, p) => sum + p.incrementalDeficitKg, 0)
      );
      return {
        dateKey: dayInfo.dateKey,
        weekdayName: dayInfo.weekdayName,
        dateLabel: dayInfo.dateLabel,
        dayOffset,
        totalIncrementalDeficitKg,
        products: dayProducts,
      };
    })
    .filter((day) => day.products.length > 0);

  const totalNetDeficitKg = roundKg(
    deficits.reduce((sum, d) => sum + d.netDeficitKg, 0)
  );
  const earliestDeficitDay =
    dailySummaries.length > 0
      ? horizonDays[dailySummaries[0].dayOffset] ?? null
      : null;

  return {
    horizonDays,
    deficits,
    dailySummaries,
    totalDeficitProducts: deficits.length,
    totalNetDeficitKg,
    earliestDeficitDay,
  };
}
