import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { DELIVERY_SLOTS } from '../../data/initialOrders';
import { CustomerRecord, CustomerStandingTier } from '../../types/customer';
import {
  DEFAULT_SELECTED_DATE_KEY,
  formatJalaliKey,
  formatJalaliSlash,
  getJalaliMonthDays,
  getJalaliWeekdayIndex,
  JalaliDate,
  parseJalaliKey,
  PERSIAN_MONTHS,
  toPersianDigits,
} from '../../utils/jalaliCalendar';

export interface CustomerOrderDraftDetails {
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerStanding: CustomerStandingTier;
  customerStandingLabel?: string;
  salesRepName: string;
  district: string;
  address: string;
  deliveryDate: string; // e.g. "1405-09-01"
  deliverySlot: string;
}

interface CustomerOrderDetailsModalProps {
  open: boolean;
  customer: CustomerRecord | null;
  defaultDateKey: string;
  defaultSalesRepName: string;
  onClose: () => void;
  onStartOrder: (details: CustomerOrderDraftDetails) => void;
}

const WEEKDAY_SHORT_HEADERS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export const CustomerOrderDetailsModal: React.FC<
  CustomerOrderDetailsModalProps
> = ({
  open,
  customer,
  defaultDateKey,
  defaultSalesRepName,
  onClose,
  onStartOrder,
}) => {
  const [buyerName, setBuyerName] = useState('');
  const [address, setAddress] = useState('');
  const [addressDropdownOpen, setAddressDropdownOpen] = useState(false);
  const [deliveryDateKey, setDeliveryDateKey] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarView, setCalendarView] = useState<{ year: number; month: number }>(
    () => {
      const parsed = parseJalaliKey(defaultDateKey) ?? {
        year: 1405,
        month: 9,
        day: 1,
      };
      return { year: parsed.year, month: parsed.month };
    }
  );
  const [hourFrom1, setHourFrom1] = useState('');
  const [hourTo1, setHourTo1] = useState('');
  const [hourFrom2, setHourFrom2] = useState('');
  const [hourTo2, setHourTo2] = useState('');
  const [error, setError] = useState('');

  const calendarWrapRef = useRef<HTMLDivElement>(null);
  const addressWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !customer) return;
    const fullName = customer.managerName
      ? `${customer.name} / ${customer.managerName}`
      : customer.name;
    const autoAddress =
      customer.address?.trim() ||
      [customer.city, customer.mainBranch].filter(Boolean).join(' - ') ||
      '';
    const initialDate = defaultDateKey || DEFAULT_SELECTED_DATE_KEY;
    const parsed = parseJalaliKey(initialDate) ?? {
      year: 1405,
      month: 9,
      day: 1,
    };

    setBuyerName(fullName);
    setAddress(autoAddress);
    setAddressDropdownOpen(false);
    setDeliveryDateKey(initialDate);
    setCalendarView({ year: parsed.year, month: parsed.month });
    setCalendarOpen(false);
    setHourFrom1('');
    setHourTo1('');
    setHourFrom2('');
    setHourTo2('');
    setError('');
  }, [open, customer, defaultDateKey]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        calendarOpen &&
        calendarWrapRef.current &&
        !calendarWrapRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false);
      }
      if (
        addressDropdownOpen &&
        addressWrapRef.current &&
        !addressWrapRef.current.contains(e.target as Node)
      ) {
        setAddressDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (calendarOpen) {
          setCalendarOpen(false);
        } else if (addressDropdownOpen) {
          setAddressDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, calendarOpen, addressDropdownOpen, onClose]);

  const savedAddressOptions = useMemo(() => {
    if (!customer) return [];
    const options: string[] = [];
    if (customer.address?.trim()) options.push(customer.address.trim());
    const branchAddr = [customer.city, customer.mainBranch]
      .filter(Boolean)
      .join(' - ')
      .trim();
    if (branchAddr && !options.includes(branchAddr)) {
      options.push(branchAddr);
    }
    return options;
  }, [customer]);

  const calendarDays = useMemo(() => {
    const daysInMonth = getJalaliMonthDays(
      calendarView.year,
      calendarView.month
    );
    const firstDayWeekday = getJalaliWeekdayIndex({
      year: calendarView.year,
      month: calendarView.month,
      day: 1,
    });
    const cells: Array<JalaliDate | null> = [];
    for (let i = 0; i < firstDayWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        year: calendarView.year,
        month: calendarView.month,
        day: d,
      });
    }
    return cells;
  }, [calendarView]);

  if (!open || !customer) return null;

  const shiftMonth = (delta: number) => {
    setCalendarView((prev) => {
      let nextMonth = prev.month + delta;
      let nextYear = prev.year;
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      } else if (nextMonth < 1) {
        nextMonth = 12;
        nextYear -= 1;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const handleSelectDate = (date: JalaliDate) => {
    setDeliveryDateKey(formatJalaliKey(date));
    setCalendarOpen(false);
    setError('');
  };

  const handleApplyQuickSlot = (slot: string) => {
    const parts = slot
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .split('تا')
      .map((s) => s.trim());
    if (parts.length === 2) {
      setHourFrom1(parts[0]);
      setHourTo1(parts[1]);
      setError('');
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (customer.standing === 'black') {
      setError(
        'این طرف حساب در فهرست بلک‌لیست قرار دارد و امکان ثبت سفارش جدید مسدود است.'
      );
      return;
    }
    if (!buyerName.trim()) {
      setError('لطفاً نام خریدار را وارد کنید.');
      return;
    }
    if (!address.trim()) {
      setError('لطفاً آدرس تحویل را وارد کنید.');
      return;
    }
    if (!deliveryDateKey) {
      setError('لطفاً روی تاریخ تحویل کلیک کرده و تاریخ را از تقویم شمسی انتخاب کنید.');
      setCalendarOpen(true);
      return;
    }

    const f1 = parseInt(hourFrom1, 10);
    const t1 = parseInt(hourTo1, 10);
    const f2 = parseInt(hourFrom2, 10);
    const t2 = parseInt(hourTo2, 10);

    const hasWindow1 =
      hourFrom1.trim() !== '' &&
      hourTo1.trim() !== '' &&
      Number.isFinite(f1) &&
      Number.isFinite(t1) &&
      f1 >= 0 &&
      t1 > 0 &&
      f1 < 24 &&
      t1 <= 24 &&
      f1 < t1;

    const hasWindow2 =
      hourFrom2.trim() !== '' &&
      hourTo2.trim() !== '' &&
      Number.isFinite(f2) &&
      Number.isFinite(t2) &&
      f2 >= 0 &&
      t2 > 0 &&
      f2 < 24 &&
      t2 <= 24 &&
      f2 < t2;

    if (!hasWindow1 && !hasWindow2) {
      setError(
        'لطفاً بازه زمانی تحویل (ساعت تحویل از و تا) را به‌صورت معتبر مشخص کنید.'
      );
      return;
    }

    const slotParts: string[] = [];
    if (hasWindow1) slotParts.push(`${toPersianDigits(f1)} تا ${toPersianDigits(t1)}`);
    if (hasWindow2) slotParts.push(`${toPersianDigits(f2)} تا ${toPersianDigits(t2)}`);

    const primaryPhone = customer.contacts[0]?.phone ?? '021-00000000';

    onStartOrder({
      customerId: customer.id,
      customerName: buyerName.trim(),
      customerPhone: primaryPhone,
      customerStanding: customer.standing,
      customerStandingLabel: customer.financialStatusLabel,
      salesRepName: customer.salesRep || defaultSalesRepName,
      district: customer.mainBranch || customer.city || 'تهران',
      address: address.trim(),
      deliveryDate: deliveryDateKey,
      deliverySlot: slotParts.join(' و '),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جزییات سفارش"
      className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleStart}
        className="bg-white w-full max-w-6xl rounded-2xl border border-slate-200 shadow-2xl overflow-visible flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm sm:text-[15px] font-bold text-slate-900">
            جزییات سفارش
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-6">
          {/* Credit standing warnings if yellow/red/black */}
          {customer.standing === 'black' && (
            <div className="p-3.5 rounded-xl bg-neutral-950 text-white text-xs flex items-start gap-2 leading-relaxed">
              <Ban className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-red-300">
                  این مشتری در فهرست بلک‌لیست قرار دارد:
                </strong>{' '}
                {customer.credit.blacklistReason ||
                  'ثبت سفارش جدید برای این مشتری مسدود است.'}
              </div>
            </div>
          )}
          {customer.standing === 'red' && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                <strong>وضعیت اعتباری قرمز:</strong> این سفارش پس از ثبت جهت تایید
                اعتباری به مدیریت ارسال می‌شود.
              </span>
            </div>
          )}
          {customer.standing === 'yellow' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>وضعیت اعتباری زرد:</strong> مشتری نزدیک به سقف/موعد است و
                سفارش پس از ثبت به صف تایید مدیریت می‌رود.
              </span>
            </div>
          )}

          {/* Horizontal Input Strip matching reference screenshot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            {/* 1. نام خریدار */}
            <div className="lg:col-span-3">
              <label
                htmlFor="order-details-buyer"
                className="block text-[11px] font-semibold text-slate-600 mb-1.5"
              >
                نام خریدار
              </label>
              <div className="relative flex items-center">
                <input
                  id="order-details-buyer"
                  type="text"
                  value={buyerName}
                  onChange={(e) => {
                    setBuyerName(e.target.value);
                    setError('');
                  }}
                  placeholder="نام خریدار..."
                  className="w-full h-10 pr-3 pl-9 text-xs sm:text-[13px] font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
                <Search className="w-4 h-4 text-[#1e3a5f] absolute left-2.5 pointer-events-none" />
              </div>
            </div>

            {/* 2. آدرس */}
            <div ref={addressWrapRef} className="lg:col-span-4 relative">
              <label
                htmlFor="order-details-address"
                className="block text-[11px] font-semibold text-slate-600 mb-1.5"
              >
                آدرس
              </label>
              <div className="relative flex items-center">
                <input
                  id="order-details-address"
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setError('');
                  }}
                  placeholder="آدرس تحویل سفارش..."
                  className="w-full h-10 pr-3 pl-8 text-xs sm:text-[13px] text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
                {savedAddressOptions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAddressDropdownOpen((prev) => !prev)}
                    aria-label="انتخاب از آدرس‌های ثبت‌شده"
                    className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 absolute left-1"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        addressDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}
              </div>

              {addressDropdownOpen && savedAddressOptions.length > 0 && (
                <div className="absolute z-40 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-xl py-1 divide-y divide-slate-100">
                  {savedAddressOptions.map((addr) => (
                    <button
                      key={addr}
                      type="button"
                      onClick={() => {
                        setAddress(addr);
                        setAddressDropdownOpen(false);
                        setError('');
                      }}
                      className="w-full px-3 py-2 text-right text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      {addr}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. تاریخ تحویل (Interactive Jalali Calendar Picker) */}
            <div ref={calendarWrapRef} className="lg:col-span-2 relative">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                تاریخ تحویل
              </label>
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseJalaliKey(deliveryDateKey);
                    if (parsed) {
                      setCalendarView({ year: parsed.year, month: parsed.month });
                    }
                    setCalendarOpen((prev) => !prev);
                  }}
                  className={`w-full h-10 pr-3 pl-7 text-xs font-bold tabular-nums bg-white border rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                    calendarOpen
                      ? 'border-[#0f5864] ring-2 ring-[#0f5864]/15'
                      : 'border-slate-300 hover:border-slate-400'
                  }`}
                >
                  <span dir="ltr" className={deliveryDateKey ? 'text-slate-900' : 'text-slate-400 font-normal'}>
                    {deliveryDateKey ? formatJalaliSlash(deliveryDateKey) : 'انتخاب تاریخ'}
                  </span>
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {deliveryDateKey && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeliveryDateKey('');
                      setCalendarOpen(true);
                    }}
                    aria-label="پاک کردن تاریخ"
                    title="پاک کردن تاریخ"
                    className="w-5 h-5 rounded-full flex items-center justify-center text-red-500 hover:bg-red-50 absolute left-1.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Jalali Calendar Popover */}
              {calendarOpen && (
                <div className="absolute z-50 mt-1.5 right-0 sm:right-auto sm:left-0 w-[280px] bg-white border border-slate-200 rounded-xl shadow-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="ماه قبل"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="text-xs font-bold text-slate-900 tabular-nums">
                      {PERSIAN_MONTHS[calendarView.month - 1]} {calendarView.year}
                    </div>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="ماه بعد"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {WEEKDAY_SHORT_HEADERS.map((wd) => (
                      <div
                        key={wd}
                        className="text-[10px] font-bold text-slate-400 py-1"
                      >
                        {wd}
                      </div>
                    ))}

                    {calendarDays.map((cell, idx) => {
                      if (!cell) {
                        return <div key={`empty-${idx}`} />;
                      }
                      const cellKey = formatJalaliKey(cell);
                      const isSelected = cellKey === deliveryDateKey;
                      const isDefaultToday = cellKey === DEFAULT_SELECTED_DATE_KEY;
                      return (
                        <button
                          key={cellKey}
                          type="button"
                          onClick={() => handleSelectDate(cell)}
                          className={`h-8 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#0f5864] text-white shadow-xs'
                              : isDefaultToday
                                ? 'bg-[#0f5864]/10 text-[#0f5864] ring-1 ring-[#0f5864]/40 hover:bg-[#0f5864]/20'
                                : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const today = parseJalaliKey(DEFAULT_SELECTED_DATE_KEY);
                        if (today) {
                          setCalendarView({ year: today.year, month: today.month });
                          handleSelectDate(today);
                        }
                      }}
                      className="text-[11px] font-bold text-[#0f5864] hover:underline px-1.5 py-1"
                    >
                      انتخاب امروز ({formatJalaliSlash(DEFAULT_SELECTED_DATE_KEY)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarOpen(false)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-md hover:bg-slate-100"
                    >
                      بستن
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. بازه زمانی تحویل (ساعت تحویل از / تا) */}
            <div className="lg:col-span-3 grid grid-cols-4 gap-1.5">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1.5 truncate">
                  ساعت تحویل از
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  dir="ltr"
                  placeholder="0"
                  value={hourFrom1}
                  onChange={(e) => {
                    setHourFrom1(e.target.value);
                    setError('');
                  }}
                  className="w-full h-10 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1.5 truncate">
                  ساعت تحویل تا
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  dir="ltr"
                  placeholder="0"
                  value={hourTo1}
                  onChange={(e) => {
                    setHourTo1(e.target.value);
                    setError('');
                  }}
                  className="w-full h-10 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1.5 truncate">
                  ساعت تحویل از
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  dir="ltr"
                  placeholder="0"
                  value={hourFrom2}
                  onChange={(e) => {
                    setHourFrom2(e.target.value);
                    setError('');
                  }}
                  className="w-full h-10 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1.5 truncate">
                  ساعت تحویل تا
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  dir="ltr"
                  placeholder="0"
                  value={hourTo2}
                  onChange={(e) => {
                    setHourTo2(e.target.value);
                    setError('');
                  }}
                  className="w-full h-10 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
            </div>
          </div>

          {/* Quick Delivery Slot Helpers */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px]">
            <span className="text-slate-500 font-semibold ml-1">
              انتخاب سریع بازه تحویل:
            </span>
            {DELIVERY_SLOTS.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => handleApplyQuickSlot(slot)}
                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#0f5864]/10 hover:text-[#0f5864] text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                {slot}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Centered Start Order CTA */}
          <div className="pt-4 pb-6 flex justify-center">
            <button
              type="submit"
              disabled={customer.standing === 'black'}
              className="px-8 py-2.5 rounded-lg bg-[#0f5864] hover:bg-[#0b434d] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              شروع سفارش
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
