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

type SupplyViewMode = 'by_product' | 'by_day';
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
  const [horizonDaysCount, setHorizonDaysCount] = useState<3 | 7>(7);
  const [viewMode, setViewMode] = useState<SupplyViewMode>('by_product');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [tempFilter, setTempFilter] = useState<SupplyTempFilter>('all');
  const [expandedProductKeys, setExpandedProductKeys] = useState<
    Record<string, boolean>
  >({});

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

  const filteredDailySummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.dailySummaries
      .map((day) => {
        const products = day.products.filter((p) => {
          if (tempFilter === 'fresh' && p.isFrozen) return false;
          if (tempFilter === 'frozen' && !p.isFrozen) return false;
          if (selectedGroup !== 'all' && p.groupName !== selectedGroup) {
            return false;
          }
          if (q) {
            const matchesName = p.productName.toLowerCase().includes(q);
            const matchesGroup = p.groupName.toLowerCase().includes(q);
            const matchesOrder = p.orders.some(
              (o) =>
                o.customerName.toLowerCase().includes(q) ||
                o.orderCode.toLowerCase().includes(q)
            );
            if (!matchesName && !matchesGroup && !matchesOrder) return false;
          }
          return true;
        });
        const totalIncrementalDeficitKg =
          Math.round(
            products.reduce((sum, p) => sum + p.incrementalDeficitKg, 0) * 100
          ) / 100;
        return {
          ...day,
          products,
          totalIncrementalDeficitKg,
        };
      })
      .filter((day) => day.products.length > 0);
  }, [report.dailySummaries, tempFilter, selectedGroup, searchQuery]);

  const filteredNetDeficitKg = useMemo(
    () =>
      Math.round(
        filteredDeficits.reduce((sum, d) => sum + d.netDeficitKg, 0) * 100
      ) / 100,
    [filteredDeficits]
  );

  const toggleExpanded = (key: string) => {
    setExpandedProductKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const firstDay = report.horizonDays[0];
  const lastDay = report.horizonDays[report.horizonDays.length - 1];

  return (
    <div className="flex flex-col gap-3 sm:gap-4 w-full min-w-0 overflow-x-hidden">
      {/* Page Header & Horizon Controls */}
      <header className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-5 shadow-2xs space-y-3.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#0f5864]">
              <PackagePlus className="w-5 h-5 shrink-0" />
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                مدیریت تأمین — کسری خالص موجودی
              </h1>
            </div>
            <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed max-w-3xl">
              نمایش صرفاً مقادیر منفی موجودی قابل فروش (خالص کسری پس از کسر موجودی فعلی انبار) برای سفارش‌ها و مراسم‌های ثبت‌شده از{' '}
              <span className="font-bold text-slate-700">
                {firstDay.weekdayName} {firstDay.dateLabel}
              </span>{' '}
              تا{' '}
              <span className="font-bold text-slate-700">
                {lastDay.weekdayName} {lastDay.dateLabel}
              </span>{' '}
              جهت برنامه‌ریزی دقیق خرید بار جدید.
            </p>
          </div>

          <div className="no-print w-full lg:w-auto grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {/* Horizon Toggle (3 Days vs 7 Days) */}
            <div className="col-span-2 sm:col-span-1 grid grid-cols-2 sm:inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setHorizonDaysCount(7)}
                className={`h-8 px-2.5 sm:px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                  horizonDaysCount === 7
                    ? 'bg-[#0f5864] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ۷ روز آینده
              </button>
              <button
                type="button"
                onClick={() => setHorizonDaysCount(3)}
                className={`h-8 px-2.5 sm:px-3 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                  horizonDaysCount === 3
                    ? 'bg-[#0f5864] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ۳ روز آینده
              </button>
            </div>

            <button
              type="button"
              onClick={onNavigateToInventory}
              className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-[#0f5864] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Boxes className="w-4 h-4 text-[#0f5864] shrink-0" />
              <span className="truncate">موجودی اقلام</span>
            </button>

            {onGenerateSampleData && (
              <button
                type="button"
                onClick={onGenerateSampleData}
                className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-[#0f5864] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-[#0f5864] shrink-0" />
                <span className="truncate">سفارش نمونه ۷ روزه</span>
              </button>
            )}

            {onPrint && (
              <button
                type="button"
                onClick={onPrint}
                className="col-span-2 sm:col-span-1 h-10 px-3.5 rounded-lg bg-[#0f5864] text-white hover:bg-[#0b434d] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>پرینت لیست تأمین</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Focused KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          <div className="p-3.5 rounded-xl bg-rose-50/75 border border-rose-200/80 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-rose-800">
                مجموع خالص کسری برای خرید
              </div>
              <div className="text-lg sm:text-xl font-bold text-rose-700 tabular-nums">
                {formatKgValue(report.totalNetDeficitKg)} کیلوگرم
              </div>
            </div>
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-slate-500">
                اقلام دارای کسری ({toPersianDigits(horizonDaysCount)} روز)
              </div>
              <div className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                {toPersianDigits(report.totalDeficitProducts)} قلم کالا
              </div>
            </div>
            <PackagePlus className="w-5 h-5 text-[#0f5864] shrink-0" />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-slate-500">
                فوری‌ترین روز کسری
              </div>
              <div className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                {report.earliestDeficitDay
                  ? `${report.earliestDeficitDay.weekdayName} ${report.earliestDeficitDay.dateLabel}`
                  : 'بدون کسری'}
              </div>
            </div>
            <CalendarDays className="w-5 h-5 text-slate-500 shrink-0" />
          </div>
        </div>
      </header>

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

        {/* View Mode Switcher */}
        <div className="grid grid-cols-2 md:inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('by_product')}
            className={`h-8 sm:h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              viewMode === 'by_product'
                ? 'bg-[#0f5864] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تفکیک بر اساس محصول
          </button>
          <button
            type="button"
            onClick={() => setViewMode('by_day')}
            className={`h-8 sm:h-7 px-2.5 sm:px-3 rounded-md text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              viewMode === 'by_day'
                ? 'bg-[#0f5864] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تفکیک روزبه‌روز ({toPersianDigits(horizonDaysCount)} روز)
          </button>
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

                      {/* Daily Incremental Chips */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.dailyDeficits.map((d) => (
                          <span
                            key={d.dateKey}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold tabular-nums"
                          >
                            <span>{d.dateLabel}:</span>
                            <span dir="ltr" className="font-bold">
                              -{formatKgValue(d.incrementalDeficitKg)}
                            </span>
                          </span>
                        ))}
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
                      <th className="py-3 px-3 whitespace-nowrap">
                        تفکیک خالص کسری روزها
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

                            <td className="py-3.5 px-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.dailyDeficits.map((d) => (
                                  <span
                                    key={d.dateKey}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold tabular-nums"
                                  >
                                    <span>{d.dateLabel}:</span>
                                    <span dir="ltr" className="font-bold">
                                      -{formatKgValue(d.incrementalDeficitKg)}
                                    </span>
                                  </span>
                                ))}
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
                      <td colSpan={5} className="py-3.5 px-4 text-slate-700">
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
        /* VIEW 2: Day-by-Day Incremental Net Deficit Breakdown */
        <section className="space-y-3">
          {filteredDailySummaries.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
              در این بازه و فیلتر، روزی با کسری جدید ثبت نشده است.
            </div>
          ) : (
            filteredDailySummaries.map((day) => (
              <div
                key={day.dateKey}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs"
              >
                <div className="px-3.5 sm:px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CalendarDays className="w-4 h-4 text-[#0f5864] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      {day.weekdayName} {day.dateLabel}
                    </span>
                    <span className="text-[11px] sm:text-xs text-slate-500">
                      ({getDayOffsetLabel(day.dayOffset)})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[11px] sm:text-xs text-slate-600 tabular-nums">
                      {toPersianDigits(day.products.length)} قلم دارای کسری جدید
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] sm:text-xs font-bold tabular-nums">
                      کسری خالص روز: {formatKgValue(day.totalIncrementalDeficitKg)} کیلوگرم
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {day.products.map((prod) => (
                    <div
                      key={`${day.dateKey}-${prod.key}`}
                      className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {prod.isFrozen && (
                            <Snowflake className="w-4 h-4 text-sky-600 shrink-0" />
                          )}
                          <span className="text-xs sm:text-[13px] font-bold text-slate-900 break-words">
                            {prod.productName}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            · {prod.groupName}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          {prod.orders.map((ord) => (
                            <button
                              key={`${ord.orderId}-${ord.deliverySlot}`}
                              type="button"
                              onClick={() =>
                                onOpenOrder(ord.orderId, ord.deliveryDate)
                              }
                              className="max-w-full min-w-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-sky-100 text-slate-700 hover:text-[#0f5864] text-[11px] font-semibold transition-colors tabular-nums"
                            >
                              <span className="truncate">{ord.customerName}</span>
                              <span className="text-slate-400 shrink-0">
                                ({formatKgValue(ord.committedWeightKg)} ک)
                              </span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="text-left shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <span
                          dir="ltr"
                          className="text-sm font-bold text-rose-700 tabular-nums"
                        >
                          -{formatKgValue(prod.incrementalDeficitKg)} کیلو
                        </span>
                        <span className="text-[10px] text-slate-500 tabular-nums">
                          تراز تجمعی تا پایان روز: {formatKgValue(prod.projectedBalanceKg)} کیلو
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
};
