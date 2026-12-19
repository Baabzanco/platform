import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  PackagePlus,
  Plus,
  Printer,
  Search,
  Snowflake,
  Table2,
  X,
} from 'lucide-react';
import { InventoryItem } from '../../types/inventory';
import { Order } from '../../types/order';
import {
  DEFAULT_SELECTED_DATE_KEY,
  toPersianDigits,
} from '../../utils/jalaliCalendar';
import { calculateSupplyDeficits } from '../../utils/supplyDeficit';

interface SupplyManagementPageProps {
  orders: Order[];
  inventoryItems: InventoryItem[];
  startDateKey?: string;
  onOpenOrder: (orderId: string, deliveryDate: string) => void;
  onNavigateToInventory: () => void;
  onGenerateSampleData?: () => void;
  onPrint?: () => void;
}

type SupplyViewMode = 'by_product' | 'matrix_by_date';
type SupplyHorizonDays = 3 | 7;
type SupplyTempFilter = 'all' | 'fresh' | 'frozen';

function formatKgValue(val: number): string {
  return new Intl.NumberFormat('fa-IR', {
    maximumFractionDigits: 2,
  }).format(val);
}

function getDayOffsetLabel(offset: number): string {
  if (offset === 0) return 'امروز';
  if (offset === 1) return 'فردا';
  return `${toPersianDigits(offset)} روز دیگر`;
}

export const SupplyManagementPage: React.FC<SupplyManagementPageProps> = ({
  orders,
  inventoryItems,
  startDateKey = DEFAULT_SELECTED_DATE_KEY,
  onOpenOrder,
  onNavigateToInventory,
  onGenerateSampleData,
  onPrint,
}) => {
  const [horizonDaysCount, setHorizonDaysCount] =
    useState<SupplyHorizonDays>(7);
  const [viewMode, setViewMode] = useState<SupplyViewMode>('by_product');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [tempFilter, setTempFilter] = useState<SupplyTempFilter>('all');
  const [expandedProductKeys, setExpandedProductKeys] = useState<
    Record<string, boolean>
  >({});
  const [selectedMatrixCell, setSelectedMatrixCell] = useState<{
    productKey: string;
    dateKey: string;
  } | null>(null);

  const report = useMemo(
    () =>
      calculateSupplyDeficits(
        orders,
        inventoryItems,
        startDateKey,
        horizonDaysCount
      ),
    [orders, inventoryItems, startDateKey, horizonDaysCount]
  );

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const d of report.deficits) {
      set.add(d.groupName);
    }
    return Array.from(set);
  }, [report.deficits]);

  const filteredDeficits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.deficits.filter((item) => {
      if (tempFilter === 'fresh' && item.isFrozen) return false;
      if (tempFilter === 'frozen' && !item.isFrozen) return false;
      if (selectedGroup !== 'all' && item.groupName !== selectedGroup) {
        return false;
      }
      if (q) {
        const matchesName = item.productName.toLowerCase().includes(q);
        const matchesGroup = item.groupName.toLowerCase().includes(q);
        const matchesOrder = item.contributingOrders.some(
          (o) =>
            o.customerName.toLowerCase().includes(q) ||
            o.orderCode.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesGroup && !matchesOrder) return false;
      }
      return true;
    });
  }, [report.deficits, tempFilter, selectedGroup, searchQuery]);

  const filteredNetDeficitKg = useMemo(
    () =>
      Math.round(
        filteredDeficits.reduce((sum, d) => sum + d.netDeficitKg, 0) * 100
      ) / 100,
    [filteredDeficits]
  );

  // Per-column daily totals for the matrix view footer
  const matrixColumnTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const day of report.horizonDays) {
      let sum = 0;
      for (const item of filteredDeficits) {
        const match = item.dailyDeficits.find((d) => d.dateKey === day.dateKey);
        if (match) sum += match.incrementalDeficitKg;
      }
      totals[day.dateKey] = Math.round(sum * 100) / 100;
    }
    return totals;
  }, [report.horizonDays, filteredDeficits]);

  const activeMatrixCellDetail = useMemo(() => {
    if (!selectedMatrixCell) return null;
    const item = filteredDeficits.find(
      (d) => d.key === selectedMatrixCell.productKey
    );
    if (!item) return null;
    const day = item.dailyDeficits.find(
      (d) => d.dateKey === selectedMatrixCell.dateKey
    );
    if (!day) return null;
    return { item, day };
  }, [selectedMatrixCell, filteredDeficits]);

  const toggleExpanded = (key: string) => {
    setExpandedProductKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="flex flex-col gap-3 sm:gap-4 w-full min-w-0 overflow-x-hidden">
      {/* Filter & View Switcher Toolbar */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-3 sm:p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:flex-1 sm:min-w-[180px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام محصول، مشتری یا کد سفارش..."
              className="w-full h-10 sm:h-9 pr-9 pl-8 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0f5864] focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="text-slate-400 hover:text-slate-700 absolute left-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {availableGroups.length > 0 && (
              <select
                aria-label="فیلتر گروه کالا"
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                className="flex-1 sm:flex-none min-w-0 h-10 sm:h-9 px-2.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0f5864]"
              >
                <option value="all">همه گروه‌ها</option>
                {availableGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200 shrink-0">
              {(
                [
                  { id: 'all', label: 'همه' },
                  { id: 'fresh', label: 'تازه' },
                  { id: 'frozen', label: 'منجمد' },
                ] as Array<{ id: SupplyTempFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTempFilter(opt.id)}
                  className={`h-8 sm:h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                    tempFilter === opt.id
                      ? 'bg-white text-[#0f5864] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Horizon Toggle (3 / 7 Days) & Two View Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
          <div
            role="group"
            aria-label="بازه زمانی پیش‌بینی تامین"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200"
          >
            {([3, 7] as SupplyHorizonDays[]).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setHorizonDaysCount(days);
                  setSelectedMatrixCell(null);
                }}
                className={`h-8 sm:h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  horizonDaysCount === days
                    ? 'bg-[#0f5864] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span>{toPersianDigits(days)} روز آینده</span>
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="حالت نمایش مدیریت تامین"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by_product'}
              onClick={() => {
                setViewMode('by_product');
                setSelectedMatrixCell(null);
              }}
              className={`h-8 sm:h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'by_product'
                  ? 'bg-[#0f5864] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Boxes className="w-3.5 h-3.5 shrink-0" />
              <span>تفکیک بر اساس محصول</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'matrix_by_date'}
              onClick={() => setViewMode('matrix_by_date')}
              className={`h-8 sm:h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                viewMode === 'matrix_by_date'
                  ? 'bg-[#0f5864] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5 shrink-0" />
              <span>جدول ماتریسی تاریخ‌ها</span>
            </button>
          </div>
        </div>
      </section>

      {/* Empty State: Zero Deficits */}
      {report.deficits.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3 shadow-2xs">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <div className="space-y-1 max-w-lg mx-auto">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              در حال حاضر هیچ کسری موجودی برای {toPersianDigits(horizonDaysCount)} روز آینده وجود ندارد
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              موجودی قابل فروش انبار پاسخگوی تمام سفارش‌های ثبت‌شده در این بازه زمانی است (یا هنوز سفارشی مازاد بر موجودی ثبت نشده است).
            </p>
          </div>
          {onGenerateSampleData && (
            <button
              type="button"
              onClick={onGenerateSampleData}
              className="h-10 px-4 rounded-lg bg-[#0f5864] text-white hover:bg-[#0b434d] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>تولید سفارش‌های نمونه ۷ روز آینده</span>
            </button>
          )}
        </section>
      ) : viewMode === 'by_product' ? (
        /* VIEW 1: Product-by-Product Net Deficit (Mobile Cards + Desktop Table) */
        <section className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden w-full min-w-0">
          {filteredDeficits.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              موردی مطابق فیلتر انتخاب‌شده یافت نشد.
            </div>
          ) : (
            <>
              {/* Mobile Card Stack (Zero Horizontal Scroll) */}
              <div className="md:hidden divide-y divide-slate-200">
                {filteredDeficits.map((item) => {
                  const isExpanded = Boolean(expandedProductKeys[item.key]);
                  return (
                    <div key={`mob-${item.key}`} className="p-3.5 space-y-2.5">
                      <div
                        onClick={() => toggleExpanded(item.key)}
                        className="flex items-start justify-between gap-2.5 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            {item.isFrozen && (
                              <Snowflake className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            )}
                            <h3 className="text-[13px] font-bold text-slate-900 leading-snug break-words">
                              {item.productName}
                            </h3>
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                            <span>{item.groupName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {toPersianDigits(item.contributingOrders.length)} ردیف سفارش
                            </span>
                          </div>
                        </div>

                        <div className="text-left shrink-0 flex flex-col items-end">
                          <span
                            dir="ltr"
                            className="text-sm font-bold text-rose-700 tabular-nums"
                          >
                            -{formatKgValue(item.netDeficitKg)} کیلو
                          </span>
                          <span className="text-[10px] font-semibold text-rose-600">
                            نیاز خرید
                          </span>
                        </div>
                      </div>

                      {/* Compact 3-Metric Strip */}
                      <div className="grid grid-cols-3 gap-1.5 p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-center">
                        <div>
                          <div className="text-[10px] text-slate-500">موجودی فعلی</div>
                          <div className="text-[11px] font-bold text-slate-800 tabular-nums">
                            {formatKgValue(item.currentStockKg)} ک
                          </div>
                        </div>
                        <div className="border-x border-slate-200">
                          <div className="text-[10px] text-slate-500">مصرف دوره</div>
                          <div className="text-[11px] font-bold text-slate-800 tabular-nums">
                            {formatKgValue(item.totalUpcomingDemandKg)} ک
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">شروع کسری</div>
                          <div className="text-[11px] font-bold text-rose-700">
                            {getDayOffsetLabel(item.firstDeficitDayOffset)}
                          </div>
                        </div>
                      </div>



                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.key)}
                        className="no-print w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center justify-between"
                      >
                        <span>مشاهده تفکیک سفارش‌ها و روزها</span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="space-y-2 pt-1">
                          {item.dailyDeficits.map((day) => (
                            <div
                              key={day.dateKey}
                              className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/70">
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900">
                                    {day.weekdayName} {day.dateLabel}
                                  </div>
                                  <div className="text-[10px] text-slate-500 tabular-nums">
                                    ابتدای روز: {formatKgValue(day.openingStockKg)} ک · سفارش: {formatKgValue(day.dayDemandKg)} ک
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-bold tabular-nums shrink-0">
                                  -{formatKgValue(day.incrementalDeficitKg)} ک
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                {day.orders.map((ord) => (
                                  <button
                                    key={`${ord.orderId}-${ord.deliverySlot}`}
                                    type="button"
                                    onClick={() =>
                                      onOpenOrder(ord.orderId, ord.deliveryDate)
                                    }
                                    className="w-full px-2.5 py-2 rounded-md bg-white border border-slate-200 text-right flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="text-[11px] font-bold text-slate-800 truncate">
                                        {ord.customerName}
                                      </div>
                                      <div className="text-[10px] text-slate-500 tabular-nums">
                                        کد {ord.orderCode} · {ord.deliverySlot}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                        {formatKgValue(ord.committedWeightKg)} ک
                                      </span>
                                      <ExternalLink className="w-3.5 h-3.5 text-[#0f5864]" />
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Mobile Total Summary Footer */}
                <div className="px-3.5 py-3 bg-slate-50 flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-slate-700">
                    جمع خالص کسری ({toPersianDigits(filteredDeficits.length)} قلم)
                  </span>
                  <span dir="ltr" className="text-sm text-rose-700 tabular-nums">
                    -{formatKgValue(filteredNetDeficitKg)} کیلو
                  </span>
                </div>
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                      <th className="py-3 px-4">محصول و گروه</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        موجودی فعلی
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        مجموع سفارش‌های {toPersianDigits(horizonDaysCount)} روز
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        اولین روز کسری
                      </th>

                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        خالص کسری (نیاز خرید)
                      </th>
                      <th className="no-print py-3 px-3 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredDeficits.map((item) => {
                      const isExpanded = Boolean(expandedProductKeys[item.key]);
                      return (
                        <React.Fragment key={item.key}>
                          <tr
                            onClick={() => toggleExpanded(item.key)}
                            className="hover:bg-rose-50/35 transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                {item.isFrozen && (
                                  <Snowflake className="w-4 h-4 text-sky-600 shrink-0" />
                                )}
                                <div>
                                  <div className="font-bold text-slate-900 text-[13px]">
                                    {item.productName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                                    <span>{item.groupName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                      {toPersianDigits(item.contributingOrders.length)} ردیف سفارش
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 text-center font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                              {formatKgValue(item.currentStockKg)} کیلو
                            </td>

                            <td className="py-3.5 px-3 text-center font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                              {formatKgValue(item.totalUpcomingDemandKg)} کیلو
                            </td>

                            <td className="py-3.5 px-3 text-center whitespace-nowrap">
                              <div className="font-bold text-slate-900">
                                {item.firstDeficitDateLabel}
                              </div>
                              <div className="text-[10px] text-rose-700 font-semibold">
                                {getDayOffsetLabel(item.firstDeficitDayOffset)}
                              </div>
                            </td>



                            <td className="py-3.5 px-4 text-left whitespace-nowrap">
                              <div className="inline-flex flex-col items-end">
                                <span
                                  dir="ltr"
                                  className="text-sm font-bold text-rose-700 tabular-nums"
                                >
                                  -{formatKgValue(item.netDeficitKg)} کیلو
                                </span>
                                <span className="text-[10px] text-rose-600 font-semibold">
                                  خرید {formatKgValue(item.netDeficitKg)} کیلو
                                </span>
                              </div>
                            </td>

                            <td className="no-print py-3.5 px-3 text-center">
                              <button
                                type="button"
                                aria-label="نمایش جزئیات روزها و سفارش‌ها"
                                aria-expanded={isExpanded}
                                className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-white hover:text-[#0f5864] inline-flex items-center justify-center"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                          </tr>

                          {/* Expanded Daily & Order-by-Order Deficit Breakdown */}
                          {isExpanded && (
                            <tr className="bg-slate-50/85">
                              <td colSpan={7} className="p-4">
                                <div className="space-y-2.5">
                                  <div className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                                    <span>
                                      جزئیات روزهایی که «{item.productName}» کسری دارد (پس از کسر موجودی قابل فروش انبار):
                                    </span>
                                    <span className="text-rose-700 tabular-nums">
                                      جمع خالص کسری: {formatKgValue(item.netDeficitKg)} کیلوگرم
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {item.dailyDeficits.map((day) => (
                                      <div
                                        key={day.dateKey}
                                        className="bg-white border border-slate-200 rounded-lg p-3 space-y-2"
                                      >
                                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                          <div>
                                            <div className="text-xs font-bold text-slate-900">
                                              {day.weekdayName} {day.dateLabel}
                                            </div>
                                            <div className="text-[10px] text-slate-500 tabular-nums">
                                              موجودی مانده ابتدای روز: {formatKgValue(day.openingStockKg)} کیلو · مجموع سفارش روز: {formatKgValue(day.dayDemandKg)} کیلو
                                            </div>
                                          </div>
                                          <span className="px-2 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold tabular-nums shrink-0">
                                            کسری خالص: {formatKgValue(day.incrementalDeficitKg)} کیلو
                                          </span>
                                        </div>

                                        <div className="space-y-1.5">
                                          {day.orders.map((ord) => (
                                            <button
                                              key={`${ord.orderId}-${ord.deliverySlot}`}
                                              type="button"
                                              onClick={() =>
                                                onOpenOrder(
                                                  ord.orderId,
                                                  ord.deliveryDate
                                                )
                                              }
                                              className="w-full px-2.5 py-2 rounded-md bg-slate-50 hover:bg-sky-50 border border-slate-200/80 text-right flex items-center justify-between gap-2 transition-colors"
                                            >
                                              <div className="min-w-0">
                                                <div className="text-[11px] font-bold text-slate-800 truncate">
                                                  {ord.customerName}
                                                </div>
                                                <div className="text-[10px] text-slate-500 tabular-nums">
                                                  کد {ord.orderCode} · بازه {ord.deliverySlot}
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                                  {formatKgValue(ord.committedWeightKg)} کیلو
                                                </span>
                                                <ExternalLink className="w-3.5 h-3.5 text-[#0f5864]" />
                                              </div>
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t-2 border-slate-200 text-xs font-bold">
                      <td colSpan={4} className="py-3.5 px-4 text-slate-700">
                        جمع کل خالص کسری اقلام نمایش‌داده‌شده ({toPersianDigits(filteredDeficits.length)} قلم کالا)
                      </td>
                      <td
                        dir="ltr"
                        className="py-3.5 px-4 text-left text-sm text-rose-700 tabular-nums whitespace-nowrap"
                      >
                        -{formatKgValue(filteredNetDeficitKg)} کیلو
                      </td>
                      <td className="no-print" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </section>
      ) : (
        /* VIEW 2: Product x Date Matrix Table */
        <section className="space-y-3 w-full min-w-0">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden w-full min-w-0">
            <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-[#0f5864] shrink-0" />
                <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">
                  جدول تامین کالاها به تفکیک تاریخ ({toPersianDigits(horizonDaysCount)} روز آینده)
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                روی هر عدد کلیک کنید تا سفارش‌های آن روز نمایش داده شود
              </span>
            </div>

            {filteredDeficits.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                موردی مطابق فیلتر انتخاب‌شده یافت نشد.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                      <th className="sticky right-0 z-10 bg-slate-50 py-3 px-4 border-l border-slate-200 min-w-[170px] whitespace-nowrap">
                        نام کالا
                      </th>
                      {report.horizonDays.map((day, idx) => (
                        <th
                          key={day.dateKey}
                          className="py-2.5 px-3 text-center border-l border-slate-200/80 min-w-[100px] whitespace-nowrap"
                        >
                          <div className="text-[11px] font-bold text-slate-900">
                            {day.dateLabel}
                          </div>
                          <div className="text-[10px] font-medium text-slate-500 mt-0.5">
                            {idx === 0
                              ? 'امروز'
                              : idx === 1
                                ? 'فردا'
                                : day.weekdayName}
                          </div>
                        </th>
                      ))}
                      <th className="py-3 px-4 text-center bg-[#0f5864]/5 text-[#0f5864] min-w-[115px] whitespace-nowrap">
                        جمع کل
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredDeficits.map((item) => (
                      <tr
                        key={`matrix-${item.key}`}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="sticky right-0 z-10 bg-white py-3 px-4 border-l border-slate-200">
                          <div className="flex items-center gap-1.5">
                            {item.isFrozen && (
                              <Snowflake className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            )}
                            <span className="font-bold text-slate-900 whitespace-nowrap">
                              {item.productName}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5 whitespace-nowrap">
                            {item.groupName}
                          </div>
                        </td>

                        {report.horizonDays.map((day) => {
                          const dayMatch = item.dailyDeficits.find(
                            (d) => d.dateKey === day.dateKey
                          );
                          const kg = dayMatch?.incrementalDeficitKg ?? 0;
                          const isSelected =
                            selectedMatrixCell?.productKey === item.key &&
                            selectedMatrixCell?.dateKey === day.dateKey;

                          return (
                            <td
                              key={`${item.key}-${day.dateKey}`}
                              className="p-1.5 text-center border-l border-slate-100 whitespace-nowrap"
                            >
                              {kg > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedMatrixCell((prev) =>
                                      prev?.productKey === item.key &&
                                      prev?.dateKey === day.dateKey
                                        ? null
                                        : {
                                            productKey: item.key,
                                            dateKey: day.dateKey,
                                          }
                                    )
                                  }
                                  className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold tabular-nums transition-all ${
                                    isSelected
                                      ? 'bg-[#0f5864] text-white ring-2 ring-[#0f5864]/30'
                                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70'
                                  }`}
                                >
                                  {formatKgValue(kg)} کیلو
                                </button>
                              ) : (
                                <span className="text-slate-300 tabular-nums">
                                  —
                                </span>
                              )}
                            </td>
                          );
                        })}

                        <td className="py-3 px-4 text-center font-bold text-[#0f5864] bg-[#0f5864]/[0.04] tabular-nums whitespace-nowrap text-[13px]">
                          {formatKgValue(item.netDeficitKg)} کیلو
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t-2 border-slate-200 text-xs font-bold">
                      <td className="sticky right-0 z-10 bg-slate-50 py-3.5 px-4 border-l border-slate-200 text-slate-800 whitespace-nowrap">
                        جمع کل ({toPersianDigits(filteredDeficits.length)} کالا)
                      </td>
                      {report.horizonDays.map((day) => {
                        const colTotal = matrixColumnTotals[day.dateKey] ?? 0;
                        return (
                          <td
                            key={`total-${day.dateKey}`}
                            className={`py-3.5 px-3 text-center border-l border-slate-200/80 tabular-nums whitespace-nowrap ${
                              colTotal > 0 ? 'text-rose-700' : 'text-slate-300'
                            }`}
                          >
                            {colTotal > 0 ? `${formatKgValue(colTotal)} کیلو` : '—'}
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4 text-center bg-[#0f5864]/10 text-[#0f5864] tabular-nums whitespace-nowrap text-sm">
                        {formatKgValue(filteredNetDeficitKg)} کیلو
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Inline Detail Panel when a Matrix Cell is Selected */}
          {activeMatrixCellDetail && (
            <div className="no-print bg-white border-2 border-[#0f5864]/40 rounded-xl p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                <div>
                  <h3 className="text-xs sm:text-[13px] font-bold text-slate-900">
                    جزئیات سفارش‌های «{activeMatrixCellDetail.item.productName}» —{' '}
                    {activeMatrixCellDetail.day.weekdayName}{' '}
                    {activeMatrixCellDetail.day.dateLabel}
                  </h3>
                  <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                    موجودی ابتدای روز: {formatKgValue(activeMatrixCellDetail.day.openingStockKg)} کیلو · کل تقاضای روز: {formatKgValue(activeMatrixCellDetail.day.dayDemandKg)} کیلو · کسری خالص روز: <strong className="text-rose-700">{formatKgValue(activeMatrixCellDetail.day.incrementalDeficitKg)} کیلو</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMatrixCell(null)}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  aria-label="بستن جزئیات"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activeMatrixCellDetail.day.orders.map((ord) => (
                  <button
                    key={`${ord.orderId}-${ord.deliverySlot}`}
                    type="button"
                    onClick={() =>
                      onOpenOrder(ord.orderId, ord.deliveryDate)
                    }
                    className="px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-sky-50 border border-slate-200 text-right flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {ord.customerName}
                      </div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        کد {ord.orderCode} · بازه {ord.deliverySlot}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-bold text-[#0f5864] tabular-nums">
                        {formatKgValue(ord.committedWeightKg)} کیلو
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#0f5864]" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
