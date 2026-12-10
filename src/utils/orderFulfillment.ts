import { InventoryItem } from '../types/inventory';
import { Order, OrderFulfillmentType } from '../types/order';

export function normalizePersianProductName(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

export function getOutOfStockOrderItems<T extends { productName: string }>(
  items: T[],
  inventoryItems: InventoryItem[]
): T[] {
  if (inventoryItems.length === 0) return [];
  const invByNorm = new Map<string, InventoryItem>();
  for (const inv of inventoryItems) {
    invByNorm.set(normalizePersianProductName(inv.name), inv);
  }
  return items.filter((item) => {
    const matched = invByNorm.get(normalizePersianProductName(item.productName));
    return !matched || matched.totalWeight <= 0;
  });
}

/**
 * Determines whether an order is a confirmed sale ("فروش قطعی") or pre-order ("پیش‌سفارش")
 * at registration time based on positive sellable stock in warehouse inventory.
 */
export function determineOrderFulfillmentType<T extends { productName: string }>(
  items: T[],
  inventoryItems: InventoryItem[]
): OrderFulfillmentType {
  if (items.length === 0) return 'pre_order';
  if (inventoryItems.length === 0) return 'confirmed_sale';

  const invByNorm = new Map<string, InventoryItem>();
  for (const inv of inventoryItems) {
    invByNorm.set(normalizePersianProductName(inv.name), inv);
  }

  for (const item of items) {
    const norm = normalizePersianProductName(item.productName);
    if (!norm) return 'pre_order';
    const matched = invByNorm.get(norm);
    if (!matched || matched.totalWeight <= 0) {
      return 'pre_order';
    }
  }

  return 'confirmed_sale';
}

/**
 * Resolves the fulfillment label for an order, preferring the persisted tag captured
 * when the order was registered, with a live inventory fallback for legacy records.
 */
export function resolveOrderFulfillmentType(
  order: Pick<Order, 'fulfillmentType' | 'items'>,
  inventoryItems: InventoryItem[]
): OrderFulfillmentType {
  if (
    order.fulfillmentType === 'confirmed_sale' ||
    order.fulfillmentType === 'pre_order'
  ) {
    return order.fulfillmentType;
  }
  return determineOrderFulfillmentType(order.items, inventoryItems);
}

export function getFulfillmentTypeLabel(type: OrderFulfillmentType): string {
  return type === 'confirmed_sale' ? 'فروش قطعی' : 'پیش‌سفارش';
}
