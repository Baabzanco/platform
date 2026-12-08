import React, { useEffect, useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { EmergencySaleLogEntry, InventoryItem } from '../types/inventory';
import { toPersianDigits } from '../utils/jalaliCalendar';

interface EmergencySalesBannerProps {
  items: InventoryItem[];
}

function formatKg(val: number): string {
  const formatted = new Intl.NumberFormat('fa-IR', {
    maximumFractionDigits: 2,
  }).format(val);
  return `${formatted} کیلو`;
}

export const EmergencySalesBanner: React.FC<EmergencySalesBannerProps> = ({
  items,
}) => {
  const activeEmergencyItems = useMemo(
    () =>
      items.filter(
        (item) =>
          Boolean(item.emergencySale?.active) &&
          (item.emergencySale?.weightKg ?? 0) > 0
      ),
    [items]
  );

  const activeSaleEntries = useMemo<EmergencySaleLogEntry[]>(() => {
    const entries: EmergencySaleLogEntry[] = [];
    for (const item of activeEmergencyItems) {
      const log = item.emergencySale?.salesLog ?? [];
      for (const entry of log) {
        if (entry.weightKg > 0) {
          entries.push(entry);
        }
      }
    }
    return entries;
  }, [activeEmergencyItems]);

  const [tickerState, setTickerState] = useState<{
    current: EmergencySaleLogEntry | null;
    exiting: EmergencySaleLogEntry | null;
    tick: number;
  }>({
    current: null,
    exiting: null,
    tick: 0,
  });

  // Sync displayed sale whenever active sale entries change
  useEffect(() => {
    if (activeSaleEntries.length === 0) {
      setTickerState((prev) =>
        prev.current === null && prev.exiting === null
          ? prev
          : { current: null, exiting: null, tick: prev.tick + 1 }
      );
      return;
    }

    setTickerState((prev) => {
      if (
        prev.current &&
        activeSaleEntries.some((entry) => entry.id === prev.current!.id)
      ) {
        const refreshed = activeSaleEntries.find(
          (entry) => entry.id === prev.current!.id
        )!;
        if (refreshed === prev.current) return prev;
        return { ...prev, current: refreshed };
      }

      const randomIdx = Math.floor(Math.random() * activeSaleEntries.length);
      const nextEntry = activeSaleEntries[randomIdx];
      return {
        current: nextEntry,
        exiting: prev.current,
        tick: prev.tick + 1,
      };
    });
  }, [activeSaleEntries]);

  // Continuously rotate randomly (no priority) among recorded sales every 3.5 seconds
  useEffect(() => {
    if (activeSaleEntries.length <= 1) return;

    const timer = window.setInterval(() => {
      setTickerState((prev) => {
        const candidates = activeSaleEntries.filter(
          (entry) => entry.id !== prev.current?.id
        );
        const pool = candidates.length > 0 ? candidates : activeSaleEntries;
        const randomEntry = pool[Math.floor(Math.random() * pool.length)] ?? null;
        if (!randomEntry) return prev;
        return {
          current: randomEntry,
          exiting: prev.current,
          tick: prev.tick + 1,
        };
      });
    }, 4500);

    return () => window.clearInterval(timer);
  }, [activeSaleEntries]);

  // Clear exiting item once its gentle upward fade-out completes
  useEffect(() => {
    if (!tickerState.exiting) return;
    const clearTimer = window.setTimeout(() => {
      setTickerState((prev) =>
        prev.exiting ? { ...prev, exiting: null } : prev
      );
    }, 1050);
    return () => window.clearTimeout(clearTimer);
  }, [tickerState.exiting, tickerState.tick]);

  if (activeEmergencyItems.length === 0) {
    return null;
  }

  const currentSale =
    tickerState.current ?? activeSaleEntries[0] ?? null;
  const exitingSale = tickerState.exiting;

  const renderSaleLine = (sale: EmergencySaleLogEntry) => (
    <>
      <span className="text-rose-300 font-medium whitespace-nowrap">
        فروش ثبت‌شده:
      </span>
      <span className="font-bold text-white whitespace-nowrap">
        {sale.salesRepName}
      </span>
      <span aria-hidden="true" className="text-rose-400">
        ·
      </span>
      <span className="font-semibold text-rose-100 whitespace-nowrap">
        {sale.productName}
      </span>
      <span aria-hidden="true" className="text-rose-400">
        ·
      </span>
      <span className="tabular-nums font-bold text-amber-200 whitespace-nowrap">
        {formatKg(sale.weightKg)}
      </span>
      {activeSaleEntries.length > 1 && (
        <span className="tabular-nums text-[11px] text-rose-300/90 whitespace-nowrap">
          ({toPersianDigits(activeSaleEntries.length)} فروش)
        </span>
      )}
    </>
  );

  return (
    <div
      role="region"
      aria-label="اقلام فروش اورژانسی"
      className="no-print w-full shrink-0 bg-rose-950 text-white border-b border-rose-800/90 px-3 sm:px-5 py-2 z-40"
    >
      <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-6">
        {/* Right Zone (RTL): All Active Emergency Items & Remaining Weights */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-rose-200 whitespace-nowrap shrink-0">
            <Flame className="w-4 h-4 text-rose-400 shrink-0" />
            <span>فروش اورژانسی</span>
          </span>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px] min-w-0">
            {activeEmergencyItems.map((item, idx) => (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-rose-700 select-none">
                    |
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="font-semibold text-white">{item.name}</span>
                  <span className="tabular-nums font-bold text-rose-200">
                    ({formatKg(item.emergencySale!.weightKg)})
                  </span>
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Left Zone (RTL): Random Live Sales Ticker (Sales Rep · Item · Sold Volume) */}
        <div className="relative overflow-hidden flex items-center justify-between lg:justify-end gap-3 text-xs sm:text-[13px] border-t border-rose-900/80 pt-1.5 lg:border-t-0 lg:pt-0 lg:border-r lg:border-rose-800/80 lg:pr-5 shrink-0 min-h-[26px]">
          {exitingSale && (
            <div
              key={`exit-${exitingSale.id}-${tickerState.tick}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1.5 lg:top-0 bottom-0 flex flex-wrap items-center lg:justify-end lg:pr-5 gap-x-2 gap-y-0.5 text-rose-50 animate-emergency-exit"
            >
              {renderSaleLine(exitingSale)}
            </div>
          )}

          {currentSale ? (
            <div
              key={`enter-${currentSale.id}-${tickerState.tick}`}
              className="flex flex-wrap items-center lg:justify-end gap-x-2 gap-y-0.5 text-rose-50 animate-emergency-enter"
            >
              {renderSaleLine(currentSale)}
            </div>
          ) : (
            <span className="text-rose-200/85 text-xs whitespace-nowrap">
              هنوز سفارشی ثبت نشده
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
