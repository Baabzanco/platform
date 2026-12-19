import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  CreditCard,
  Package,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { PRODUCT_CATALOG } from '../../data/initialOrders';
import { CustomerRecord } from '../../types/customer';
import { InventoryItem } from '../../types/inventory';
import { CreateInPersonSaleInput, Order } from '../../types/order';
import {
  CatalogPickerAddPayload,
  ProductCatalogPickerModal,
} from '../modals/ProductCatalogPickerModal';
import {
  calculateItemTotal,
  calculateOrderTotal,
  formatRial,
  formatWeight,
} from '../../utils/formatters';
import { formatJalaliDisplay, toPersianDigits } from '../../utils/jalaliCalendar';

interface InPersonSalesPageProps {
  orders: Order[];
  allRetailOrders?: Order[];
  customers?: CustomerRecord[];
  inventoryItems?: InventoryItem[];
  selectedDateKey?: string;
  printingOrderId: string | null;
  onPrintAll: () => void;
  onSelectOrder: (orderId: string) => void;
  onOpenNewSale: () => void;
  onOpenNewSaleForCustomer?: (customer: CustomerRecord) => void;
  onCreateRetailSale?: (input: CreateInPersonSaleInput) => void;
  onDeleteRetailSale?: (orderId: string) => void;
}

type MainTab = 'in_person' | 'retail';
type InPersonFilter = 'all' | 'rejected_docs' | 'pending_finance' | 'verified';
type RetailReportScope = 'selected_day' | 'all_dates';

interface RetailDraftRow {
  id: string;
  productName: string;
  weight: string;
  unitPrice: string;
}

interface CatalogOption {
  name: string;
  group?: string;
  defaultUnitPrice: number;
  stockWeight: number | null;
}

interface RetailProductReportRow {
  key: string;
  productName: string;
  saleCount: number;
  totalWeight: number;
  totalRial: number;
  avgUnitPrice: number;
  sharePercent: number;
}

function normalizePersianSearch(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function normalizePhoneDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
}

function isRejectedInPerson(order: Order): boolean {
  return Boolean(
    order.driverDelivery?.financeRejected &&
      !order.driverDelivery?.sentToFinance
  );
}

function isVerifiedInPerson(order: Order): boolean {
  return Boolean(
    order.driverDelivery?.sentToFinance &&
      order.driverDelivery?.financeVerified
  );
}

function isPendingFinanceInPerson(order: Order): boolean {
  return Boolean(
    order.driverDelivery?.sentToFinance &&
      !order.driverDelivery?.financeVerified
  );
}

interface RetailProductSelectProps {
  value: string;
  options: CatalogOption[];
  onChange: (name: string, defaultUnitPrice?: number) => void;
}

const RetailProductSelect: React.FC<RetailProductSelectProps> = ({
  value,
  options,
  onChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setIsTyping(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const normQuery = normalizePersianSearch(value);
  const filtered = useMemo(() => {
    if (!isTyping || !normQuery) return options;
    return options.filter(
      (opt) =>
        normalizePersianSearch(opt.name).includes(normQuery) ||
        (opt.group && normalizePersianSearch(opt.group).includes(normQuery))
    );
  }, [options, isTyping, normQuery]);

  const exactExists = useMemo(
    () =>
      Boolean(normQuery) &&
      options.some((opt) => normalizePersianSearch(opt.name) === normQuery),
    [options, normQuery]
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          placeholder="جستجو یا انتخاب کالا..."
          onFocus={() => {
            setOpen(true);
            setIsTyping(false);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setIsTyping(true);
          }}
          className="w-full h-10 pr-8 pl-14 text-xs sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/15 focus:border-[#0f5864]"
        />
        <div className="absolute left-1.5 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="پاک کردن کالا"
              onClick={() => {
                onChange('');
                setOpen(true);
                setIsTyping(true);
                inputRef.current?.focus();
              }}
              className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="نمایش لیست کالاها"
            onClick={() => {
              setOpen((prev) => !prev);
              setIsTyping(false);
              if (!open) inputRef.current?.focus();
            }}
            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl py-1">
          {filtered.length > 0 ? (
            filtered.map((opt) => {
              const isSelected =
                normalizePersianSearch(opt.name) === normQuery;
              return (
                <button
                  key={opt.name}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(opt.name, opt.defaultUnitPrice);
                    setOpen(false);
                    setIsTyping(false);
                  }}
                  className={`w-full px-3 py-2 text-right text-xs flex items-center justify-between gap-2 transition-colors ${
                    isSelected
                      ? 'bg-[#0f5864]/10 text-[#0f5864]'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold inline-flex items-center gap-1 max-w-full">
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">{opt.name}</span>
                    </div>
                    {opt.group && (
                      <div className="text-[10px] text-slate-400 truncate">
                        {opt.group}
                      </div>
                    )}
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div className="text-[11px] font-bold text-[#0f5864]">
                      {new Intl.NumberFormat('fa-IR').format(opt.defaultUnitPrice)}{' '}
                      ریال
                    </div>
                    {opt.stockWeight !== null && (
                      <div
                        className={`text-[10px] ${
                          opt.stockWeight <= 0
                            ? 'text-red-600 font-semibold'
                            : 'text-emerald-700'
                        }`}
                      >
                        موجودی: {formatWeight(opt.stockWeight)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="px-3 py-2 text-[11px] text-slate-500">
              کالایی با این نام در فهرست یافت نشد.
            </div>
          )}

          {value.trim() && !exactExists && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(value.trim());
                setOpen(false);
                setIsTyping(false);
              }}
              className="w-full px-3 py-2 text-right text-xs font-bold text-[#0f5864] border-t border-slate-100 hover:bg-[#0f5864]/5 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ثبت دستی «{value.trim()}»</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const InPersonSalesPage: React.FC<InPersonSalesPageProps> = ({
  orders,
  allRetailOrders,
  customers = [],
  inventoryItems = [],
  selectedDateKey = '',
  printingOrderId,
  onPrintAll,
  onSelectOrder,
  onOpenNewSale,
  onOpenNewSaleForCustomer,
  onCreateRetailSale,
  onDeleteRetailSale,
}) => {
  const [activeTab, setActiveTab] = useState<MainTab>('in_person');

  // --- Tab 1: In-Person Sales state ---
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<InPersonFilter>('all');
  const [customerSearch, setCustomerSearch] = useState('');

  // --- Tab 2: Retail Sales state ---
  const [retailReportScope, setRetailReportScope] =
    useState<RetailReportScope>('all_dates');
  const [retailError, setRetailError] = useState('');
  const [retailCatalogPickerOpen, setRetailCatalogPickerOpen] = useState(false);
  const [retailConfirmDeleteId, setRetailConfirmDeleteId] = useState<
    string | null
  >(null);

  const catalogOptions = useMemo<CatalogOption[]>(() => {
    const map = new Map<string, CatalogOption>();
    for (const inv of inventoryItems) {
      map.set(normalizePersianSearch(inv.name), {
        name: inv.name,
        group: inv.group,
        defaultUnitPrice: inv.price,
        stockWeight: inv.totalWeight,
      });
    }
    for (const prod of PRODUCT_CATALOG) {
      const key = normalizePersianSearch(prod.name);
      if (!map.has(key)) {
        map.set(key, {
          name: prod.name,
          defaultUnitPrice: prod.defaultUnitPrice,
          stockWeight: null,
        });
      }
    }
    return Array.from(map.values());
  }, [inventoryItems]);

  const makeBlankRetailRow = (index = 0): RetailDraftRow => {
    const def = catalogOptions[index % catalogOptions.length];
    return {
      id: `retail-draft-${Date.now()}-${index}-${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      productName: '',
      weight: '',
      unitPrice: def ? '' : '',
    };
  };

  const [retailRows, setRetailRows] = useState<RetailDraftRow[]>([]);

  // Split day orders strictly between Tab 1 and Tab 2
  const inPersonOnlyOrders = useMemo(
    () => orders.filter((o) => !o.isRetailSale),
    [orders]
  );

  const retailDayOrders = useMemo(
    () => orders.filter((o) => Boolean(o.isRetailSale)),
    [orders]
  );

  const effectiveAllRetailOrders = useMemo(
    () => allRetailOrders ?? retailDayOrders,
    [allRetailOrders, retailDayOrders]
  );

  // --- Tab 1 computed ---
  const summary = useMemo(() => {
    let totalWeight = 0;
    let totalRial = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let verifiedCount = 0;

    for (const order of inPersonOnlyOrders) {
      totalWeight += order.items.reduce(
        (sum, it) => sum + it.requestedWeight,
        0
      );
      totalRial += calculateOrderTotal(order);
      if (isRejectedInPerson(order)) rejectedCount += 1;
      else if (isVerifiedInPerson(order)) verifiedCount += 1;
      else pendingCount += 1;
    }

    return {
      count: inPersonOnlyOrders.length,
      totalWeight: Number(totalWeight.toFixed(2)),
      totalRial,
      pendingCount,
      rejectedCount,
      verifiedCount,
    };
  }, [inPersonOnlyOrders]);

  const filteredOrders = useMemo(() => {
    const q = normalizePersianSearch(searchQuery);
    const qDigits = normalizePhoneDigits(searchQuery);
    const list = inPersonOnlyOrders.filter((order) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'rejected_docs' && isRejectedInPerson(order)) ||
        (filter === 'pending_finance' && isPendingFinanceInPerson(order)) ||
        (filter === 'verified' && isVerifiedInPerson(order));

      if (!matchesFilter) return false;
      if (!q) return true;

      return (
        order.code.toLowerCase().includes(q) ||
        normalizePersianSearch(order.customerName).includes(q) ||
        (Boolean(qDigits) &&
          normalizePhoneDigits(order.customerPhone).includes(qDigits)) ||
        normalizePersianSearch(order.inPersonPaymentMethod ?? '').includes(q) ||
        order.items.some((i) =>
          normalizePersianSearch(i.productName).includes(q)
        )
      );
    });

    return [...list].sort((a, b) => {
      const rank = (o: Order) =>
        isRejectedInPerson(o) ? 0 : isPendingFinanceInPerson(o) ? 1 : 2;
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return b.lastActionAt - a.lastActionAt;
    });
  }, [inPersonOnlyOrders, searchQuery, filter]);

  const matchingCustomersForRepeat = useMemo(() => {
    const q = normalizePersianSearch(customerSearch);
    const qDigits = normalizePhoneDigits(customerSearch);
    if (!q && !qDigits) return [];
    return customers
      .filter((c) => {
        const nameMatch = normalizePersianSearch(c.name).includes(q);
        const managerMatch = normalizePersianSearch(c.managerName).includes(q);
        const codeMatch = c.accountCode.includes(qDigits || q);
        const phoneMatch =
          Boolean(qDigits) &&
          c.contacts.some((cnt) =>
            normalizePhoneDigits(cnt.phone).includes(qDigits)
          );
        return nameMatch || managerMatch || codeMatch || phoneMatch;
      })
      .slice(0, 6);
  }, [customers, customerSearch]);

  // --- Tab 2 computed ---
  const retailDraftSummary = useMemo(() => {
    let totalWeight = 0;
    let totalRial = 0;
    let validLines = 0;
    for (const row of retailRows) {
      const name = row.productName.trim();
      const w = parseFloat(row.weight);
      const p = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);
      if (name && Number.isFinite(w) && w > 0 && Number.isFinite(p) && p > 0) {
        validLines += 1;
        totalWeight += w;
        totalRial += Math.round(w * p);
      }
    }
    return {
      totalWeight: Number(totalWeight.toFixed(2)),
      totalRial,
      validLines,
    };
  }, [retailRows]);

  const reportSourceOrders = useMemo(() => {
    if (retailReportScope === 'selected_day') return retailDayOrders;
    return effectiveAllRetailOrders;
  }, [retailReportScope, retailDayOrders, effectiveAllRetailOrders]);

  const retailProductReport = useMemo(() => {
    const map = new Map<
      string,
      {
        productName: string;
        saleCount: number;
        totalWeight: number;
        totalRial: number;
      }
    >();

    let grandWeight = 0;
    let grandRial = 0;
    let totalLines = 0;

    for (const order of reportSourceOrders) {
      for (const item of order.items) {
        const key = normalizePersianSearch(item.productName);
        if (!key) continue;
        const w = item.requestedWeight;
        const lineTotal = calculateItemTotal(item);
        const existing = map.get(key);
        if (existing) {
          existing.saleCount += 1;
          existing.totalWeight += w;
          existing.totalRial += lineTotal;
        } else {
          map.set(key, {
            productName: item.productName.trim(),
            saleCount: 1,
            totalWeight: w,
            totalRial: lineTotal,
          });
        }
        grandWeight += w;
        grandRial += lineTotal;
        totalLines += 1;
      }
    }

    const rows: RetailProductReportRow[] = Array.from(map.entries())
      .map(([key, entry]) => ({
        key,
        productName: entry.productName,
        saleCount: entry.saleCount,
        totalWeight: Number(entry.totalWeight.toFixed(2)),
        totalRial: entry.totalRial,
        avgUnitPrice:
          entry.totalWeight > 0
            ? Math.round(entry.totalRial / entry.totalWeight)
            : 0,
        sharePercent:
          grandRial > 0 ? Math.round((entry.totalRial / grandRial) * 100) : 0,
      }))
      .sort((a, b) => b.totalRial - a.totalRial);

    return {
      rows,
      grandWeight: Number(grandWeight.toFixed(2)),
      grandRial,
      orderCount: reportSourceOrders.length,
      totalLines,
      productVariety: rows.length,
    };
  }, [reportSourceOrders]);

  const sortedRetailDayOrders = useMemo(
    () => [...retailDayOrders].sort((a, b) => b.lastActionAt - a.lastActionAt),
    [retailDayOrders]
  );

  // --- Tab 2 handlers ---
  const handleRetailProductChange = (
    rowId: string,
    name: string,
    defaultUnitPrice?: number
  ) => {
    const matched =
      defaultUnitPrice !== undefined
        ? { defaultUnitPrice }
        : catalogOptions.find(
            (opt) =>
              normalizePersianSearch(opt.name) === normalizePersianSearch(name)
          );
    setRetailRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              productName: name,
              unitPrice: matched
                ? String(matched.defaultUnitPrice)
                : row.unitPrice,
            }
          : row
      )
    );
    setRetailError('');
  };

  const handleRetailFieldChange = (
    rowId: string,
    field: 'weight' | 'unitPrice',
    value: string
  ) => {
    setRetailRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
    setRetailError('');
  };

  const handleAddRetailRow = () => {
    setRetailRows((prev) => [...prev, makeBlankRetailRow(prev.length)]);
  };

  const handleAddRetailFromCatalog = (payload: CatalogPickerAddPayload) => {
    setRetailError('');
    setRetailRows((prev) => {
      const normalizedTarget = normalizePersianSearch(payload.productName);
      const matchIndex = prev.findIndex(
        (r) =>
          normalizePersianSearch(r.productName) === normalizedTarget &&
          Math.round(parseFloat(r.unitPrice)) === payload.unitPrice
      );

      if (matchIndex >= 0) {
        return prev.map((row, idx) => {
          if (idx !== matchIndex) return row;
          const prevWeight = parseFloat(row.weight);
          const mergedWeight = Number(
            (
              (Number.isFinite(prevWeight) ? prevWeight : 0) +
              payload.requestedWeight
            ).toFixed(2)
          );
          return {
            ...row,
            weight: String(mergedWeight),
          };
        });
      }

      return [
        ...prev,
        {
          id: `retail-cat-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          productName: payload.productName,
          weight: String(payload.requestedWeight),
          unitPrice: String(payload.unitPrice),
        },
      ];
    });
  };

  const handleRemoveRetailRow = (rowId: string) => {
    setRetailRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleRetailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateRetailSale) return;

    if (retailRows.length === 0) {
      setRetailError(
        'لطفاً حداقل یک کالا از لیست کامل محصولات انتخاب و اضافه کنید.'
      );
      return;
    }

    const validItems: CreateInPersonSaleInput['items'] = [];
    for (let i = 0; i < retailRows.length; i += 1) {
      const row = retailRows[i];
      const name = row.productName.trim();
      const weight = parseFloat(row.weight);
      const unitPrice = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);

      if (!name) {
        setRetailError(
          `لطفاً نام کالا را در ردیف ${toPersianDigits(i + 1)} انتخاب یا وارد کنید.`
        );
        return;
      }
      if (!Number.isFinite(weight) || weight <= 0) {
        setRetailError(
          `لطفاً وزن معتبر (بیشتر از صفر) برای «${name}» وارد کنید.`
        );
        return;
      }
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        setRetailError(
          `لطفاً قیمت واحد معتبر (ریال) برای «${name}» وارد کنید.`
        );
        return;
      }

      validItems.push({
        productName: name,
        weight: Number(weight.toFixed(2)),
        unitPrice,
      });
    }

    onCreateRetailSale({
      customerName: 'مشتری خرده‌فروشی',
      paymentMethod: 'خرده‌فروشی',
      deliveryDate: selectedDateKey,
      isRetailSale: true,
      items: validItems,
    });

    setRetailRows([]);
    setRetailError('');
  };

  return (
    <div className="flex flex-col gap-3.5 sm:gap-4 w-full">
      {/* Header */}
      <header className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-sm sm:text-[13px] text-slate-500">
          <span className="hidden sm:inline">داشبورد مدیریت</span>
          <ChevronLeft className="hidden sm:inline w-4 h-4 text-slate-400" />
          <h1 className="font-bold text-slate-900 text-base sm:text-[14px]">
            فروش حضوری
          </h1>
          <span className="text-slate-300">·</span>
          <span className="text-xs text-slate-500 hidden md:inline">
            {activeTab === 'in_person'
              ? 'ثبت با نام و شماره تماس (افزودن خودکار به لیست طرف حساب‌ها)'
              : 'ثبت سریع کالا، وزن و قیمت بدون نیاز به نام و شماره مشتری'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrintAll}
            title={
              activeTab === 'in_person'
                ? 'پرینت لیست فروش حضوری'
                : 'پرینت گزارش خرده‌فروشی'
            }
            className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-white text-[#0f5864] border border-[#0f5864] hover:bg-[#0f5864] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">
              {activeTab === 'in_person' ? 'پرینت لیست' : 'پرینت گزارش'}
            </span>
          </button>

          {activeTab === 'in_person' && (
            <button
              type="button"
              onClick={onOpenNewSale}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              ثبت فروش حضوری جدید
            </button>
          )}
        </div>
      </header>

      {/* Main Two-Tab Switcher */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('in_person')}
          className={`flex-1 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === 'in_person'
              ? 'bg-[#0f5864] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Store className="w-4 h-4 shrink-0" />
          <span>فروش حضوری</span>
          <span
            className={`tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'in_person'
                ? 'bg-white/20 text-white'
                : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            {toPersianDigits(inPersonOnlyOrders.length)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('retail')}
          className={`flex-1 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all ${
            activeTab === 'retail'
              ? 'bg-[#0f5864] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>خرده‌فروشی</span>
          <span
            className={`tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold ${
              activeTab === 'retail'
                ? 'bg-white/20 text-white'
                : 'bg-slate-200/80 text-slate-700'
            }`}
          >
            {toPersianDigits(retailDayOrders.length)}
          </span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: IN-PERSON SALES (with Customer Lookup & Auto-Add Account)  */}
      {/* ================================================================= */}
      {activeTab === 'in_person' && (
        <>
          {/* Quick Repeat-Order Search in Customer Accounts */}
          <section className="no-print bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#0f5864]/10 text-[#0f5864] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">
                    جستجوی طرف حساب برای ثبت سفارش مجدد
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    مشتریان حضوری جدید به‌صورت خودکار به لیست طرف حساب‌ها اضافه می‌شوند تا دفعه بعد سریع پیدا شوند.
                  </p>
                </div>
              </div>
              <span className="tabular-nums text-[11px] font-semibold text-slate-500 shrink-0">
                {toPersianDigits(customers.length)} طرف حساب ثبت‌شده
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="نام طرف حساب، نام مدیر، کد حساب یا شماره تماس را جستجو کنید..."
                className="w-full h-11 sm:h-10 pr-10 pl-9 text-sm sm:text-xs bg-slate-50/70 border border-slate-200 rounded-xl sm:rounded-lg focus:outline-none focus:bg-white focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
              />
              {customerSearch && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجوی طرف حساب"
                  onClick={() => setCustomerSearch('')}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 absolute left-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {customerSearch.trim() && (
              <div>
                {matchingCustomersForRepeat.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">
                      طرف حسابی با «<strong>{customerSearch.trim()}</strong>» یافت نشد.
                    </span>
                    <button
                      type="button"
                      onClick={onOpenNewSale}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      ثبت سفارش و افزودن به طرف حساب‌ها
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {matchingCustomersForRepeat.map((cust) => {
                      const phone = cust.contacts[0]?.phone || 'ثبت‌نشده';
                      return (
                        <div
                          key={cust.id}
                          className="border border-slate-200 rounded-xl p-3 bg-slate-50/50 hover:border-[#0f5864] hover:bg-white transition-colors flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-xs text-slate-900 truncate">
                              {cust.name}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                              <span
                                dir="ltr"
                                className="tabular-nums inline-flex items-center gap-1 text-slate-700 font-medium"
                              >
                                <Phone className="w-3 h-3 text-[#0f5864]" />
                                {phone}
                              </span>
                              <span className="tabular-nums">
                                کد: {toPersianDigits(cust.accountCode)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenNewSaleForCustomer
                                ? onOpenNewSaleForCustomer(cust)
                                : onOpenNewSale()
                            }
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            سفارش مجدد
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Summary Bar */}
          <div className="no-print bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200">
            <div className="px-4 py-3">
              <span className="block text-[11px] text-slate-500 mb-0.5">
                تعداد فروش حضوری روز
              </span>
              <span className="tabular-nums text-base font-bold text-slate-900">
                {toPersianDigits(summary.count)} فاکتور
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[11px] text-slate-500 mb-0.5">
                مجموع وزن تحویلی
              </span>
              <span className="tabular-nums text-base font-bold text-slate-900">
                {formatWeight(summary.totalWeight)}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[11px] text-slate-500 mb-0.5">
                جمع کل فروش حضوری
              </span>
              <span className="tabular-nums text-base font-bold text-[#0f5864]">
                {formatRial(summary.totalRial)}
              </span>
            </div>
            <div className="px-4 py-3">
              <span className="block text-[11px] text-slate-500 mb-0.5">
                وضعیت بررسی صدور فاکتور
              </span>
              <div className="tabular-nums text-xs font-bold flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                <span className="text-emerald-700">
                  {toPersianDigits(summary.verifiedCount)} تاییدشده
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-amber-700">
                  {toPersianDigits(summary.pendingCount)} در انتظار
                </span>
                {summary.rejectedCount > 0 && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="text-red-700">
                      {toPersianDigits(summary.rejectedCount)} نیازمند اصلاح
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Search & Segmented Filter */}
          <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو کد، نام، شماره تماس، نحوه خرید یا محصول..."
                className="w-full sm:w-80 h-11 sm:h-9 pr-9 sm:pr-8 pl-3 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl sm:rounded-lg focus:outline-none focus:border-[#0f5864]"
              />
            </div>

            <div className="overflow-x-auto no-scrollbar -mx-1 px-1">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl sm:rounded-lg">
                {(
                  [
                    { id: 'all', label: 'همه' },
                    {
                      id: 'rejected_docs',
                      label:
                        summary.rejectedCount > 0
                          ? `نیازمند اصلاح مدارک (${toPersianDigits(summary.rejectedCount)})`
                          : 'نیازمند اصلاح مدارک',
                    },
                    { id: 'pending_finance', label: 'در انتظار تایید فاکتور' },
                    { id: 'verified', label: 'تایید شده' },
                  ] as Array<{ id: InPersonFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Orders List */}
          <div className="flex flex-col gap-3">
            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0f5864]/10 text-[#0f5864] mx-auto flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  {inPersonOnlyOrders.length === 0
                    ? 'در این تاریخ هنوز فروش حضوری ثبت نشده است.'
                    : 'سفارشی با فیلتر یا جستجوی فعلی یافت نشد.'}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  سفارش‌های ثبت‌شده در این تب با نام و شماره تماس مشتری در لیست طرف حساب‌ها ذخیره می‌شوند و مستقیم برای بخش صدور فاکتور ارسال می‌گردند.
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {inPersonOnlyOrders.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilter('all');
                      }}
                      className="min-h-[42px] px-4 py-2 text-xs font-bold text-[#0f5864] bg-white border border-[#0f5864] rounded-xl hover:bg-[#0f5864] hover:text-white transition-colors"
                    >
                      نمایش همه فروش‌های حضوری
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenNewSale}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold bg-[#0f5864] text-white rounded-xl hover:bg-[#0b434d] transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      ثبت اولین فروش حضوری
                    </button>
                  )}
                </div>
              </div>
            ) : (
              filteredOrders.map((order) => {
                const rejected = isRejectedInPerson(order);
                const verified = isVerifiedInPerson(order);
                const orderTotal = calculateOrderTotal(order);
                const totalWeight = Number(
                  order.items
                    .reduce((sum, it) => sum + it.requestedWeight, 0)
                    .toFixed(2)
                );
                const hasBothPhotos = Boolean(
                  order.driverDelivery?.invoicePhoto &&
                    order.driverDelivery?.paymentReceiptPhoto
                );

                const cardBorder = rejected
                  ? 'border-2 border-red-500 bg-white shadow-md ring-2 ring-red-500/20'
                  : verified
                    ? 'border border-emerald-300 bg-emerald-50/15 hover:border-emerald-500'
                    : 'border border-slate-200 bg-white hover:border-[#0f5864]';

                return (
                  <article
                    key={order.id}
                    className={`order-card-printable ${
                      printingOrderId === order.id ? 'print-target' : ''
                    } rounded-2xl sm:rounded-xl overflow-hidden transition-all ${cardBorder}`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectOrder(order.id)}
                      onKeyDown={(e) => {
                        if (
                          e.target === e.currentTarget &&
                          (e.key === 'Enter' || e.key === ' ')
                        ) {
                          e.preventDefault();
                          onSelectOrder(order.id);
                        }
                      }}
                      className="w-full text-right block cursor-pointer active:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0f5864]"
                    >
                      {rejected && (
                        <div className="no-print px-4 sm:px-5 py-2 bg-red-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            مدارک توسط صدور فاکتور رد شد — نیازمند ثبت عکس مجدد
                          </span>
                          <span className="text-[11px] opacity-95 truncate max-w-[280px]">
                            {order.driverDelivery?.financeRejectionReason}
                          </span>
                        </div>
                      )}

                      <div className="p-4 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 sm:gap-x-5 gap-y-2.5 flex-1 items-center text-[13px]">
                          <div>
                            <span className="block text-[11px] text-slate-500 mb-0.5">
                              کد سفارش
                            </span>
                            <span
                              className={`tabular-nums text-base font-bold ${
                                rejected ? 'text-red-700' : 'text-[#0056b3]'
                              }`}
                            >
                              {order.code}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[11px] text-slate-500 mb-0.5">
                              مشتری / طرف حساب
                            </span>
                            <span className="font-bold text-slate-900 block truncate">
                              {order.customerName}
                            </span>
                            {order.customerPhone && (
                              <span
                                dir="ltr"
                                className="tabular-nums text-[11px] text-slate-500 block text-right truncate"
                              >
                                {order.customerPhone}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="block text-[11px] text-slate-500 mb-0.5">
                              نحوه خرید
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 max-w-full">
                              <CreditCard className="w-3.5 h-3.5 text-[#0f5864] shrink-0" />
                              <span className="truncate">
                                {order.inPersonPaymentMethod || 'ثبت‌نشده'}
                              </span>
                            </span>
                          </div>

                          <div>
                            <span className="block text-[11px] text-slate-500 mb-0.5">
                              مبلغ و وزن کل
                            </span>
                            <div className="tabular-nums font-bold text-[#0f5864]">
                              {formatRial(orderTotal)}
                            </div>
                            <div className="tabular-nums text-[11px] text-slate-500">
                              {formatWeight(totalWeight)} ·{' '}
                              {toPersianDigits(order.items.length)} قلم
                            </div>
                          </div>

                          <div className="col-span-2 sm:col-span-1">
                            <span className="block text-[11px] text-slate-500 mb-0.5">
                              وضعیت صدور فاکتور
                            </span>
                            {rejected ? (
                              <span className="font-bold text-xs text-red-700">
                                رد مدارک — ثبت عکس مجدد
                              </span>
                            ) : verified ? (
                              <span className="font-bold text-xs text-emerald-700 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                مدارک تایید شد
                              </span>
                            ) : (
                              <span className="font-bold text-xs text-amber-700 inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                در انتظار تایید فاکتور
                              </span>
                            )}
                            <div className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                              <Camera className="w-3 h-3 shrink-0" />
                              <span>
                                {hasBothPhotos
                                  ? 'عکس فاکتور و رسید پیوست شده'
                                  : 'مدارک ناقص'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="no-print pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 flex items-center justify-between sm:justify-end gap-1.5 text-xs font-bold text-[#0f5864] shrink-0">
                          <span>
                            {rejected ? 'اصلاح عکس‌ها' : 'مشاهده جزئیات'}
                          </span>
                          <ChevronLeft className="w-4 h-4" />
                        </div>
                      </div>
                    </div>

                    {/* Print-only Detail Table */}
                    <div className="hidden print:block border-t border-slate-200 bg-white">
                      <div className="px-5 py-2 text-xs text-slate-600 border-b border-slate-100">
                        نحوه خرید: <strong>{order.inPersonPaymentMethod}</strong>
                        {order.customerPhone && (
                          <>
                            {' · '}تلفن: <strong dir="ltr">{order.customerPhone}</strong>
                          </>
                        )}
                      </div>
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="text-right px-5 py-2">نام محصول</th>
                            <th className="text-right px-5 py-2">وزن</th>
                            <th className="text-right px-5 py-2">قیمت واحد</th>
                            <th className="text-right px-5 py-2">جمع ردیف</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {order.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-5 py-2 font-medium">
                                {item.productName}
                              </td>
                              <td className="tabular-nums px-5 py-2">
                                {formatWeight(item.requestedWeight)}
                              </td>
                              <td className="tabular-nums px-5 py-2">
                                {new Intl.NumberFormat('fa-IR').format(
                                  item.unitPrice
                                )}
                              </td>
                              <td className="tabular-nums px-5 py-2 font-semibold">
                                {formatRial(calculateItemTotal(item))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: RETAIL SALES (No Name/Phone + Product Sales Report)        */}
      {/* ================================================================= */}
      {activeTab === 'retail' && (
        <div className="flex flex-col gap-4">
          {/* Quick Inline Retail Entry Form */}
          <form
            onSubmit={handleRetailSubmit}
            className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3 bg-[#0f5864]/5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#0f5864]" />
                <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">
                  ثبت سریع فروش خرده‌فروشی ({toPersianDigits(retailRows.length)} ردیف)
                </h2>
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  (بدون نیاز به نام و شماره تلفن مشتری)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRetailCatalogPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                  <span>انتخاب از لیست کامل محصولات</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddRetailRow}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>ردیف دستی</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {retailRows.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#0f5864]/35 bg-[#0f5864]/[0.03] text-center space-y-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-slate-700">
                    هنوز کالایی برای این فروش خرده‌فروشی انتخاب نشده است.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    لیست کامل محصولات تازه و منجمد را باز کنید، وزن و قیمت هر کالا را وارد کرده و به فاکتور خرده‌فروشی اضافه نمایید.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetailCatalogPickerOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    <span>باز کردن لیست کامل محصولات (تازه و منجمد)</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Column Headers */}
                  <div className="hidden md:grid md:grid-cols-12 gap-3 px-1 text-[11px] font-bold text-slate-500">
                    <div className="md:col-span-5">نام کالا</div>
                    <div className="md:col-span-2">وزن (کیلوگرم)</div>
                    <div className="md:col-span-2">قیمت واحد (ریال/کیلو)</div>
                    <div className="md:col-span-2">جمع ردیف</div>
                    <div className="md:col-span-1 text-center">حذف</div>
                  </div>

                  <div className="space-y-2.5">
                    {retailRows.map((row, idx) => {
                      const w = parseFloat(row.weight);
                      const p = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);
                      const rowTotal =
                        Number.isFinite(w) &&
                        w > 0 &&
                        Number.isFinite(p) &&
                        p > 0
                          ? Math.round(w * p)
                          : 0;

                      return (
                        <div
                          key={row.id}
                          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-3 items-center p-3 md:p-0 bg-slate-50/70 md:bg-transparent border border-slate-200 md:border-0 rounded-xl"
                        >
                          <div className="md:col-span-5">
                            <label className="md:hidden block text-[11px] font-bold text-slate-600 mb-1">
                              نام کالا (ردیف {toPersianDigits(idx + 1)})
                            </label>
                            <RetailProductSelect
                              value={row.productName}
                              options={catalogOptions}
                              onChange={(name, price) =>
                                handleRetailProductChange(row.id, name, price)
                              }
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="md:hidden block text-[11px] font-bold text-slate-600 mb-1">
                              وزن (کیلوگرم)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              dir="ltr"
                              value={row.weight}
                              onChange={(e) =>
                                handleRetailFieldChange(
                                  row.id,
                                  'weight',
                                  e.target.value
                                )
                              }
                              placeholder="مثلاً: 2.5"
                              className="w-full h-10 px-3 text-xs sm:text-[13px] tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/15 focus:border-[#0f5864]"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="md:hidden block text-[11px] font-bold text-slate-600 mb-1">
                              قیمت واحد (ریال)
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              value={row.unitPrice}
                              onChange={(e) =>
                                handleRetailFieldChange(
                                  row.id,
                                  'unitPrice',
                                  e.target.value.replace(/[^\d]/g, '')
                                )
                              }
                              placeholder="قیمت هر کیلو"
                              className="w-full h-10 px-3 text-xs sm:text-[13px] tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/15 focus:border-[#0f5864]"
                            />
                          </div>

                          <div className="md:col-span-2 flex items-center justify-between md:block">
                            <span className="md:hidden text-[11px] text-slate-500">
                              جمع ردیف:
                            </span>
                            <span className="tabular-nums text-xs sm:text-[13px] font-bold text-[#0f5864]">
                              {rowTotal > 0 ? formatRial(rowTotal) : '—'}
                            </span>
                          </div>

                          <div className="md:col-span-1 flex justify-end md:justify-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRetailRow(row.id)}
                              aria-label="حذف ردیف"
                              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {retailError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{retailError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 ml-1">وزن کل:</span>
                    <span className="tabular-nums font-bold text-slate-900">
                      {formatWeight(retailDraftSummary.totalWeight)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 ml-1">مبلغ کل:</span>
                    <span className="tabular-nums font-bold text-sm text-[#0f5864]">
                      {formatRial(retailDraftSummary.totalRial)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  ثبت فروش خرده‌فروشی
                </button>
              </div>
            </div>
          </form>

          {/* Retail Product Sales Aggregate Report */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">
                    گزارش مجموع فروش کالاها در خرده‌فروشی
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {retailReportScope === 'selected_day'
                      ? `آمار تجمیعی تاریخ ${selectedDateKey ? formatJalaliDisplay(selectedDateKey) : 'انتخاب‌شده'}`
                      : 'آمار تجمیعی تمام فروش‌های خرده‌فروشی ثبت‌شده'}
                  </p>
                </div>
              </div>

              <div className="no-print inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg">
                <button
                  type="button"
                  onClick={() => setRetailReportScope('all_dates')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    retailReportScope === 'all_dates'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  همه تاریخ‌ها
                </button>
                <button
                  type="button"
                  onClick={() => setRetailReportScope('selected_day')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    retailReportScope === 'selected_day'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  تاریخ انتخاب‌شده
                </button>
              </div>
            </div>

            {/* Report KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 border-b border-slate-200 bg-slate-50/40">
              <div className="px-4 py-3">
                <span className="block text-[11px] text-slate-500 mb-0.5">
                  تعداد فروش خرده‌فروشی
                </span>
                <span className="tabular-nums text-base font-bold text-slate-900">
                  {toPersianDigits(retailProductReport.orderCount)} ثبت
                </span>
              </div>
              <div className="px-4 py-3">
                <span className="block text-[11px] text-slate-500 mb-0.5">
                  تنوع کالای فروخته‌شده
                </span>
                <span className="tabular-nums text-base font-bold text-slate-900">
                  {toPersianDigits(retailProductReport.productVariety)} کالا
                </span>
              </div>
              <div className="px-4 py-3">
                <span className="block text-[11px] text-slate-500 mb-0.5">
                  مجموع وزن فروخته‌شده
                </span>
                <span className="tabular-nums text-base font-bold text-slate-900">
                  {formatWeight(retailProductReport.grandWeight)}
                </span>
              </div>
              <div className="px-4 py-3">
                <span className="block text-[11px] text-slate-500 mb-0.5">
                  جمع کل فروش خرده‌فروشی
                </span>
                <span className="tabular-nums text-base font-bold text-[#0f5864]">
                  {formatRial(retailProductReport.grandRial)}
                </span>
              </div>
            </div>

            {/* Report Table */}
            {retailProductReport.rows.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Package className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">
                  هنوز فروشی در این بازه برای گزارش خرده‌فروشی ثبت نشده است.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="text-right px-4 py-2.5 font-bold">#</th>
                      <th className="text-right px-4 py-2.5 font-bold">نام کالا</th>
                      <th className="text-right px-4 py-2.5 font-bold">
                        دفعات فروش
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold">
                        مجموع وزن
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold">
                        میانگین قیمت واحد
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold">
                        مجموع مبلغ فروش
                      </th>
                      <th className="text-right px-4 py-2.5 font-bold w-36">
                        سهم از فروش
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {retailProductReport.rows.map((row, idx) => (
                      <tr key={row.key} className="hover:bg-slate-50/70">
                        <td className="tabular-nums px-4 py-3 text-slate-400 font-semibold">
                          {toPersianDigits(idx + 1)}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          {row.productName}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-700">
                          {toPersianDigits(row.saleCount)} مرتبه
                        </td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-900">
                          {formatWeight(row.totalWeight)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-700">
                          {formatRial(row.avgUnitPrice)}
                        </td>
                        <td className="tabular-nums px-4 py-3 font-bold text-[#0f5864]">
                          {formatRial(row.totalRial)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0f5864] rounded-full"
                                style={{
                                  width: `${Math.max(4, row.sharePercent)}%`,
                                }}
                              />
                            </div>
                            <span className="tabular-nums text-[11px] font-bold text-slate-700 w-9 text-left">
                              {toPersianDigits(row.sharePercent)}٪
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                      <td className="px-4 py-3" colSpan={2}>
                        جمع کل
                      </td>
                      <td className="tabular-nums px-4 py-3">
                        {toPersianDigits(retailProductReport.totalLines)} قلم
                      </td>
                      <td className="tabular-nums px-4 py-3">
                        {formatWeight(retailProductReport.grandWeight)}
                      </td>
                      <td className="px-4 py-3 text-slate-400">—</td>
                      <td className="tabular-nums px-4 py-3 text-[#0f5864]">
                        {formatRial(retailProductReport.grandRial)}
                      </td>
                      <td className="tabular-nums px-4 py-3 text-left">
                        ۱۰۰٪
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* Recorded Retail Sales for Selected Day */}
          <section className="no-print space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs sm:text-[13px] font-bold text-slate-800">
                فروش‌های خرده‌فروشی ثبت‌شده در تاریخ انتخاب‌شده
              </h3>
              <span className="tabular-nums text-[11px] text-slate-500">
                {toPersianDigits(sortedRetailDayOrders.length)} مورد
              </span>
            </div>

            {sortedRetailDayOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                در این تاریخ هنوز فروش خرده‌فروشی ثبت نشده است. از فرم بالای صفحه استفاده کنید.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {sortedRetailDayOrders.map((order) => {
                  const totalWeight = Number(
                    order.items
                      .reduce((s, it) => s + it.requestedWeight, 0)
                      .toFixed(2)
                  );
                  const totalRial = calculateOrderTotal(order);
                  const isConfirmingDelete = retailConfirmDeleteId === order.id;

                  return (
                    <article
                      key={order.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5 sm:px-4 sm:py-3 flex flex-col gap-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="tabular-nums text-sm font-bold text-[#0056b3]">
                            #{order.code}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {order.createdAt}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-left">
                            <span className="tabular-nums text-sm font-bold text-[#0f5864] block">
                              {formatRial(totalRial)}
                            </span>
                            <span className="tabular-nums text-[11px] text-slate-500">
                              {formatWeight(totalWeight)} ·{' '}
                              {toPersianDigits(order.items.length)} قلم
                            </span>
                          </div>

                          {onDeleteRetailSale &&
                            (isConfirmingDelete ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRetailSale(order.id);
                                    setRetailConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-600 text-white hover:bg-red-700"
                                >
                                  تایید حذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRetailConfirmDeleteId(null)}
                                  className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200"
                                >
                                  انصراف
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setRetailConfirmDeleteId(order.id)}
                                aria-label="حذف فروش خرده‌فروشی"
                                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex items-center gap-2"
                          >
                            <span className="font-bold text-slate-800">
                              {item.productName}
                            </span>
                            <span className="tabular-nums text-slate-600">
                              {formatWeight(item.requestedWeight)}
                            </span>
                            <span className="text-slate-300">×</span>
                            <span className="tabular-nums text-slate-600">
                              {new Intl.NumberFormat('fa-IR').format(
                                item.unitPrice
                              )}
                            </span>
                            <span className="text-slate-300">=</span>
                            <span className="tabular-nums font-bold text-[#0f5864]">
                              {formatRial(calculateItemTotal(item))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ProductCatalogPickerModal
        open={retailCatalogPickerOpen}
        inventoryItems={inventoryItems}
        existingRows={retailRows.map((r) => ({
          rowId: r.id,
          productName: r.productName,
          requestedWeight: r.weight,
          unitPrice: r.unitPrice,
        }))}
        onAddProduct={handleAddRetailFromCatalog}
        onRemoveRow={handleRemoveRetailRow}
        onClose={() => setRetailCatalogPickerOpen(false)}
      />
    </div>
  );
};
