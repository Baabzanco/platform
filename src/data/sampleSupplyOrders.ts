import { Order } from '../types/order';
import { addJalaliDays, formatJalaliKey } from '../utils/jalaliCalendar';
import { parseJalaliKey } from '../utils/supplyDeficit';

// Kept intentionally empty so no sample orders are ever seeded into the live order store.
export const SAMPLE_SUPPLY_ORDERS: Order[] = [];

interface TestOrderSeed {
  dayOffset: number;
  code: string;
  customerName: string;
  district: string;
  deliverySlot: string;
  items: Array<{
    productName: string;
    weight: number;
    unitPrice: number;
  }>;
}

const TEST_ORDER_SEEDS: TestOrderSeed[] = [
  // Day 0 (امروز)
  {
    dayOffset: 0,
    code: 'T-101',
    customerName: 'رستوران بورسا کباب اوی (شعبه ایران مال) / خانم احرابی',
    district: 'منطقه ۲۲',
    deliverySlot: '۱۰:۰۰ تا ۱۲:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 14, unitPrice: 14_500_000 },
      { productName: 'فیله گوسفندی', weight: 8, unitPrice: 24_500_000 },
      { productName: 'راسته بره', weight: 40, unitPrice: 10_500_000 },
      { productName: 'مرغ کامل', weight: 80, unitPrice: 1_450_000 },
    ],
  },
  {
    dayOffset: 0,
    code: 'T-102',
    customerName: 'باغ تالار قصر سفید / آقای رحیمی',
    district: 'سعادت‌آباد',
    deliverySlot: '۱۲:۰۰ تا ۱۴:۰۰',
    items: [
      { productName: 'ران معمولی', weight: 90, unitPrice: 16_800_000 },
      { productName: 'شیشلیک شمش', weight: 18, unitPrice: 23_800_000 },
      { productName: 'ماهیچه گوسفندی', weight: 25, unitPrice: 22_000_000 },
      { productName: 'سردست بدون گردن ممتاز', weight: 30, unitPrice: 18_600_000 },
      { productName: 'گردن معمولی با دور ( سایز 1700 تا 2500 )', weight: 35, unitPrice: 11_800_000 },
      { productName: 'مرغ کامل', weight: 60, unitPrice: 1_450_000 },
    ],
  },

  // Day 1 (فردا)
  {
    dayOffset: 1,
    code: 'T-103',
    customerName: 'هتل آرمان تهران / آقای سلیمانی',
    district: 'ونک',
    deliverySlot: '۰۹:۰۰ تا ۱۱:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 18, unitPrice: 14_500_000 },
      { productName: 'ماهیچه ران بدون سر قلم', weight: 16, unitPrice: 21_500_000 },
      { productName: 'راسته بره', weight: 55, unitPrice: 10_500_000 },
      { productName: 'راسته بره منجمد', weight: 22, unitPrice: 9_800_000 },
      { productName: 'مرغ کامل', weight: 120, unitPrice: 1_450_000 },
    ],
  },
  {
    dayOffset: 1,
    code: 'T-104',
    customerName: 'تهیه غذای به‌پخت شعبه ۲ / آقای مقدس',
    district: 'پونک',
    deliverySlot: '۱۳:۰۰ تا ۱۵:۰۰',
    items: [
      { productName: 'شیشلیک شمش', weight: 22, unitPrice: 23_800_000 },
      { productName: 'ماهیچه گوسفندی', weight: 30, unitPrice: 22_000_000 },
      { productName: 'چرخ‌کرده مخصوص', weight: 60, unitPrice: 13_200_000 },
      { productName: 'ران معمولی', weight: 110, unitPrice: 16_800_000 },
    ],
  },

  // Day 2
  {
    dayOffset: 2,
    code: 'T-105',
    customerName: 'رستوران قصر ماه منیر / آقای مهندس ملک‌لو',
    district: 'نیاوران',
    deliverySlot: '۱۰:۰۰ تا ۱۲:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 12, unitPrice: 14_500_000 },
      { productName: 'فیله گوسفندی', weight: 12, unitPrice: 24_500_000 },
      { productName: 'راسته بره', weight: 35, unitPrice: 10_500_000 },
      { productName: 'سردست بدون گردن ممتاز', weight: 50, unitPrice: 18_600_000 },
      { productName: 'ران گوسفندی منجمد', weight: 30, unitPrice: 15_400_000 },
    ],
  },
  {
    dayOffset: 2,
    code: 'T-106',
    customerName: 'رستوران کلک‌چال / آقای سراج',
    district: 'ولنجک',
    deliverySlot: '۱۴:۰۰ تا ۱۶:۰۰',
    items: [
      { productName: 'ماهیچه گوسفندی', weight: 18, unitPrice: 22_000_000 },
      { productName: 'گردن معمولی با دور ( سایز 1700 تا 2500 )', weight: 28, unitPrice: 11_800_000 },
      { productName: 'چرخ‌کرده مخصوص', weight: 70, unitPrice: 13_200_000 },
      { productName: 'کفدست بدون استخوان ممتاز گوساله', weight: 50, unitPrice: 15_600_000 },
      { productName: 'ران معمولی', weight: 85, unitPrice: 16_800_000 },
      { productName: 'مرغ کامل', weight: 150, unitPrice: 1_450_000 },
    ],
  },

  // Day 3
  {
    dayOffset: 3,
    code: 'T-107',
    customerName: 'کبابی ناب / آقای بابایی',
    district: 'یوسف‌آباد',
    deliverySlot: '۰۹:۰۰ تا ۱۱:۰۰',
    items: [
      { productName: 'فیله گوسفندی', weight: 10, unitPrice: 24_500_000 },
      { productName: 'شیشلیک شمش', weight: 15, unitPrice: 23_800_000 },
      { productName: 'ماهیچه ران بدون سر قلم', weight: 20, unitPrice: 21_500_000 },
      { productName: 'راسته بره منجمد', weight: 18, unitPrice: 9_800_000 },
    ],
  },
  {
    dayOffset: 3,
    code: 'T-108',
    customerName: 'دیزی‌سرای ولیعصر / آقای ساعدی',
    district: 'ولیعصر',
    deliverySlot: '۱۱:۰۰ تا ۱۳:۰۰',
    items: [
      { productName: 'چرخ‌کرده مخصوص', weight: 50, unitPrice: 13_200_000 },
      { productName: 'کفدست بدون استخوان ممتاز گوساله', weight: 65, unitPrice: 15_600_000 },
      { productName: 'ران معمولی', weight: 75, unitPrice: 16_800_000 },
    ],
  },

  // Day 4
  {
    dayOffset: 4,
    code: 'T-109',
    customerName: 'تشریفات بردیا / وحید حری',
    district: 'فرمانیه',
    deliverySlot: '۱۰:۰۰ تا ۱۲:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 16, unitPrice: 14_500_000 },
      { productName: 'ماهیچه ران بدون سر قلم', weight: 14, unitPrice: 21_500_000 },
      { productName: 'ماهیچه گوسفندی', weight: 24, unitPrice: 22_000_000 },
      { productName: 'راسته بره', weight: 45, unitPrice: 10_500_000 },
      { productName: 'ران گوسفندی منجمد', weight: 28, unitPrice: 15_400_000 },
    ],
  },
  {
    dayOffset: 4,
    code: 'T-110',
    customerName: 'رستوران یگانه / آقای شکرالهی',
    district: 'تهرانپارس',
    deliverySlot: '۱۳:۰۰ تا ۱۵:۰۰',
    items: [
      { productName: 'سردست بدون گردن ممتاز', weight: 40, unitPrice: 18_600_000 },
      { productName: 'گردن معمولی با دور ( سایز 1700 تا 2500 )', weight: 32, unitPrice: 11_800_000 },
      { productName: 'مرغ کامل', weight: 110, unitPrice: 1_450_000 },
    ],
  },

  // Day 5
  {
    dayOffset: 5,
    code: 'T-111',
    customerName: 'فست فود بمب علی / آقای کریمی',
    district: 'ستارخان',
    deliverySlot: '۰۹:۰۰ تا ۱۱:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 10, unitPrice: 14_500_000 },
      { productName: 'فیله گوسفندی', weight: 14, unitPrice: 24_500_000 },
      { productName: 'شیشلیک شمش', weight: 20, unitPrice: 23_800_000 },
      { productName: 'چرخ‌کرده مخصوص', weight: 80, unitPrice: 13_200_000 },
      { productName: 'راسته بره منجمد', weight: 25, unitPrice: 9_800_000 },
    ],
  },
  {
    dayOffset: 5,
    code: 'T-112',
    customerName: 'رستوران بورسا کباب اوی (شعبه ایران مال) / خانم احرابی',
    district: 'منطقه ۲۲',
    deliverySlot: '۱۲:۰۰ تا ۱۴:۰۰',
    items: [
      { productName: 'کفدست بدون استخوان ممتاز گوساله', weight: 45, unitPrice: 15_600_000 },
      { productName: 'ران معمولی', weight: 95, unitPrice: 16_800_000 },
    ],
  },

  // Day 6
  {
    dayOffset: 6,
    code: 'T-113',
    customerName: 'باغ تالار قصر سفید / آقای رحیمی',
    district: 'سعادت‌آباد',
    deliverySlot: '۱۰:۰۰ تا ۱۲:۰۰',
    items: [
      { productName: 'قلوه گاه تکر بره', weight: 15, unitPrice: 14_500_000 },
      { productName: 'ماهیچه ران بدون سر قلم', weight: 18, unitPrice: 21_500_000 },
      { productName: 'ماهیچه گوسفندی', weight: 16, unitPrice: 22_000_000 },
      { productName: 'ران گوسفندی منجمد', weight: 24, unitPrice: 15_400_000 },
    ],
  },
  {
    dayOffset: 6,
    code: 'T-114',
    customerName: 'هتل آرمان تهران / آقای سلیمانی',
    district: 'ونک',
    deliverySlot: '۱۲:۰۰ تا ۱۴:۰۰',
    items: [
      { productName: 'سردست بدون گردن ممتاز', weight: 25, unitPrice: 18_600_000 },
      { productName: 'گردن معمولی با دور ( سایز 1700 تا 2500 )', weight: 22, unitPrice: 11_800_000 },
      { productName: 'کفدست بدون استخوان ممتاز گوساله', weight: 38, unitPrice: 15_600_000 },
      { productName: 'مرغ کامل', weight: 130, unitPrice: 1_450_000 },
    ],
  },
];

/**
 * Generates realistic test orders relative to `startDateKey` strictly for previewing
 * the Supply Management matrix table without mutating live orders or localStorage.
 */
export function buildSampleSupplyOrders(startDateKey: string): Order[] {
  const base = parseJalaliKey(startDateKey);
  const now = Date.now();

  return TEST_ORDER_SEEDS.map((seed, idx) => {
    const deliveryDate = formatJalaliKey(addJalaliDays(base, seed.dayOffset));
    return {
      id: `supply-test-${seed.code.toLowerCase()}`,
      code: seed.code,
      deliverySlot: seed.deliverySlot,
      customerName: seed.customerName,
      customerPhone: '۰۹۱۲۳۴۵۶۷۸۹',
      district: seed.district,
      address: `${seed.district} — نشانی نمونه تستی`,
      notes: 'سفارش نمونه تستی جهت نمایش جدول ماتریسی مدیریت تامین',
      callDurationSeconds: 0,
      status: 'in_production',
      items: seed.items.map((item, itemIdx) => ({
        id: `supply-test-item-${idx}-${itemIdx}`,
        productName: item.productName,
        requestedWeight: item.weight,
        producedWeight: null,
        revisedWeight: null,
        previousWeightBeforeDiscrepancy: null,
        deliveredWeight: null,
        returnedWeight: 0,
        unitPrice: item.unitPrice,
      })),
      driverName: 'تعیین نشده',
      routeOrder: idx + 1,
      deliveryDate,
      seenByDept: {
        production: true,
        finance: false,
        shipping: false,
      },
      createdAt: 'داده تستی',
      lastActionAt: now,
    };
  });
}
