import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ChevronDown,
  FilePlus2,
  Flag,
  Flame,
  Plus,
  Search,
  Send,
  ShoppingCart,
  Trash2,
  Undo2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ALL_DEPARTMENT_LABELS,
  DELIVERY_SLOTS,
  PRODUCT_CATALOG,
} from '../../data/initialOrders';
import { SALES_REPS } from '../../data/initialCustomers';
import { CustomerRecord, CustomerStandingTier } from '../../types/customer';
import { InventoryItem } from '../../types/inventory';
import { CreateOrderInput, Order, ToastType } from '../../types/order';
import { playWarningBeep } from '../../utils/audioSynth';
import { formatRial, formatWeight } from '../../utils/formatters';
import { CalendarDayInfo, toPersianDigits } from '../../utils/jalaliCalendar';
import { determineOrderFulfillmentType } from '../../utils/orderFulfillment';
import { OrderFulfillmentBadge } from '../OrderFulfillmentBadge';
import {
  CatalogPickerAddPayload,
  ProductCatalogPickerModal,
} from './ProductCatalogPickerModal';

const STANDING_OPTIONS: Array<{
  id: CustomerStandingTier;
  label: string;
  activeClass: string;
  dotClass: string;
}> = [
  {
    id: 'green',
    label: 'سبز (نقدی / فعال)',
    activeClass: 'bg-emerald-50 border-emerald-500 text-emerald-900',
    dotClass: 'bg-emerald-500',
  },
  {
    id: 'yellow',
    label: 'زرد (نزدیک سقف)',
    activeClass: 'bg-amber-50 border-amber-500 text-amber-950',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'red',
    label: 'قرمز (اتمام اعتبار)',
    activeClass: 'bg-red-50 border-red-500 text-red-900',
    dotClass: 'bg-red-600',
  },
  {
    id: 'black',
    label: 'مشکی (بلک‌لیست)',
    activeClass: 'bg-slate-900 border-slate-900 text-white',
    dotClass: 'bg-white',
  },
];

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function formatKgFa(val: number): string {
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(val)} کیلو`;
}

interface CatalogOption {
  name: string;
  group?: string;
  defaultUnitPrice: number;
  stockWeight: number | null; // null = custom / untracked
  inventoryItem?: InventoryItem;
}

interface InvoiceProductComboboxProps {
  value: string;
  options: CatalogOption[];
  isZeroStock: boolean;
  onSelect: (name: string, unitPrice?: number, stockWeight?: number | null) => void;
}

const InvoiceProductCombobox: React.FC<InvoiceProductComboboxProps> = ({
  value,
  options,
  isZeroStock,
  onSelect,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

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

  const normalizedQuery = normalizePersian(value);

  const filteredOptions = useMemo(() => {
    if (!isTyping || !normalizedQuery) return options;
    return options.filter(
      (opt) =>
        normalizePersian(opt.name).includes(normalizedQuery) ||
        (opt.group && normalizePersian(opt.group).includes(normalizedQuery))
    );
  }, [options, isTyping, normalizedQuery]);

  const exactMatchExists = useMemo(
    () =>
      Boolean(normalizedQuery) &&
      options.some((opt) => normalizePersian(opt.name) === normalizedQuery),
    [options, normalizedQuery]
  );

  const handleChoose = (opt: CatalogOption) => {
    onSelect(opt.name, opt.defaultUnitPrice, opt.stockWeight);
    setOpen(false);
    setIsTyping(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setIsTyping(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filteredOptions.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      }
      return;
    }
    if (e.key === 'Enter' && open) {
      e.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target) {
        handleChoose(target);
      } else {
        setOpen(false);
        setIsTyping(false);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={value}
          placeholder="جستجو یا انتخاب محصول..."
          onFocus={() => {
            setOpen(true);
            setIsTyping(false);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            onSelect(e.target.value);
            setOpen(true);
            setIsTyping(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full h-10 pr-8 pl-14 text-xs sm:text-[13px] bg-white border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
            isZeroStock
              ? 'border-red-400 focus:border-red-600 focus:ring-red-500/20'
              : 'border-slate-300 focus:border-[#0f5864] focus:ring-[#0f5864]/15'
          }`}
        />
        <div className="absolute left-1.5 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="پاک کردن نام محصول"
              onClick={() => {
                onSelect('');
                setOpen(true);
                setIsTyping(true);
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label="باز کردن فهرست محصولات"
            onClick={() => {
              setOpen((prev) => !prev);
              setIsTyping(false);
              if (!open) inputRef.current?.focus();
            }}
            className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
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
        <div
          role="listbox"
          className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl py-1"
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt, index) => {
              const isSelected = normalizePersian(opt.name) === normalizedQuery;
              const isHighlighted = index === activeIndex;
              const outOfStock = opt.stockWeight !== null && opt.stockWeight <= 0;
              const hasEmergency = Boolean(opt.inventoryItem?.emergencySale?.active);
              const priorityLevel = opt.inventoryItem?.salesPriorityLevel ?? null;

              return (
                <button
                  key={opt.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleChoose(opt)}
                  className={`w-full px-3 py-2 text-right text-xs flex items-center justify-between gap-2 transition-colors ${
                    hasEmergency
                      ? isHighlighted
                        ? 'bg-rose-100 text-rose-950 border-r-4 border-r-rose-500'
                        : 'bg-rose-50/70 text-rose-950 border-r-4 border-r-rose-500 hover:bg-rose-100/70'
                      : priorityLevel
                        ? isHighlighted
                          ? 'bg-amber-100 text-amber-950 border-r-4 border-r-amber-500'
                          : 'bg-amber-50/70 text-amber-950 border-r-4 border-r-amber-500 hover:bg-amber-100/70'
                        : isHighlighted
                          ? outOfStock
                            ? 'bg-red-50 text-red-900'
                            : 'bg-[#0f5864]/10 text-[#0f5864]'
                          : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 font-semibold max-w-full">
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#0f5864] shrink-0" />
                      )}
                      {hasEmergency && (
                        <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      )}
                      {priorityLevel && (
                        <Flag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span className="truncate">{opt.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-slate-500">
                      {opt.group && <span className="truncate">{opt.group}</span>}
                      {priorityLevel && (
                        <span className="font-bold text-amber-700">
                          اولویت {toPersianDigits(priorityLevel)}
                        </span>
                      )}
                      {hasEmergency && (
                        <span className="font-bold text-rose-700">
                          فروش اورژانسی
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-left shrink-0 tabular-nums">
                    {opt.stockWeight !== null && (
                      <div
                        className={`text-[11px] font-bold ${
                          outOfStock ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {outOfStock
                          ? 'ناموجود (۰ کیلو)'
                          : `موجودی: ${formatKgFa(opt.stockWeight)}`}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500">
                      {new Intl.NumberFormat('fa-IR').format(opt.defaultUnitPrice)} ریال
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="px-3 py-2 text-[11px] text-slate-500">
              محصولی با این نام در انبار یافت نشد.
            </div>
          )}

          {value.trim() && !exactMatchExists && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelect(value.trim());
                setOpen(false);
                setIsTyping(false);
              }}
              className="w-full px-3 py-2 text-right text-xs font-bold text-[#0f5864] border-t border-slate-100 hover:bg-[#0f5864]/5 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                ثبت دستی با نام «{value.trim()}»
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface InvoiceDraftRow {
  rowId: string;
  productName: string;
  requestedWeight: string;
  unitPrice: string;
  notes?: string;
}

interface NewInvoiceModalProps {
  open: boolean;
  editingOrder: Order | null;
  preselectedCustomer?: CustomerRecord | null;
  defaultSalesRepName?: string;
  defaultDateKey: string;
  weekDays: CalendarDayInfo[];
  customers: CustomerRecord[];
  inventoryItems: InventoryItem[];
  onNotify?: (title: string, message: string, tag: string, type: ToastType) => void;
  onClose: () => void;
  onCreateOrder: (input: CreateOrderInput) => void;
  onResubmitOrder: (orderId: string, input: CreateOrderInput) => void;
}

export const NewInvoiceModal: React.FC<NewInvoiceModalProps> = ({
  open,
  editingOrder,
  preselectedCustomer = null,
  defaultSalesRepName = SALES_REPS[0],
  defaultDateKey,
  weekDays,
  customers,
  inventoryItems,
  onNotify,
  onClose,
  onCreateOrder,
  onResubmitOrder,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [salesRepName, setSalesRepName] = useState<string>(defaultSalesRepName);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerStanding, setCustomerStanding] =
    useState<CustomerStandingTier>('green');
  const [customerStandingLabel, setCustomerStandingLabel] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(defaultDateKey);
  const [deliverySlot, setDeliverySlot] = useState(DELIVERY_SLOTS[2]);
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<InvoiceDraftRow[]>([]);
  const [catalogPickerOpen, setCatalogPickerOpen] = useState(false);
  const [zeroStockAcknowledged, setZeroStockAcknowledged] = useState(false);
  const [error, setError] = useState('');

  // Merge inventory items with fallback PRODUCT_CATALOG so every item has live stock & price
  const catalogOptions = useMemo<CatalogOption[]>(() => {
    const map = new Map<string, CatalogOption>();
    for (const inv of inventoryItems) {
      map.set(normalizePersian(inv.name), {
        name: inv.name,
        group: inv.group,
        defaultUnitPrice: inv.price,
        stockWeight: inv.totalWeight,
        inventoryItem: inv,
      });
    }
    for (const prod of PRODUCT_CATALOG) {
      const key = normalizePersian(prod.name);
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

  const inventoryByNormalizedName = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const inv of inventoryItems) {
      map.set(normalizePersian(inv.name), inv);
    }
    return map;
  }, [inventoryItems]);

  const makeEmptyRow = (idx: number): InvoiceDraftRow => {
    const inStockOptions = catalogOptions.filter(
      (opt) => opt.stockWeight === null || opt.stockWeight > 0
    );
    const pool = inStockOptions.length > 0 ? inStockOptions : catalogOptions;
    const defaultProd = pool[idx % pool.length] ?? PRODUCT_CATALOG[0];
    return {
      rowId: `row-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      productName: defaultProd.name,
      requestedWeight: '10',
      unitPrice: String(defaultProd.defaultUnitPrice),
      notes: '',
    };
  };

  useEffect(() => {
    if (!open) return;

    if (editingOrder) {
      const matchedCust = editingOrder.customerId
        ? customers.find((c) => c.id === editingOrder.customerId)
        : undefined;
      setSelectedCustomerId(editingOrder.customerId ?? '');
      setSalesRepName(matchedCust?.salesRep || defaultSalesRepName);
      setCustomerName(editingOrder.customerName);
      setCustomerPhone(editingOrder.customerPhone);
      setCustomerStanding(editingOrder.customerStanding ?? 'green');
      setCustomerStandingLabel(editingOrder.customerStandingLabel ?? '');
      setDistrict(editingOrder.district);
      setAddress(editingOrder.address);
      setDeliveryDate(editingOrder.deliveryDate || defaultDateKey);
      setDeliverySlot(editingOrder.deliverySlot || DELIVERY_SLOTS[2]);
      setNotes(editingOrder.notes);
      setRows(
        editingOrder.items.map((item, idx) => ({
          rowId: `edit-row-${idx}-${item.id}`,
          productName: item.productName,
          requestedWeight: String(item.requestedWeight),
          unitPrice: String(item.unitPrice),
          notes: item.notes ?? '',
        }))
      );
      setZeroStockAcknowledged(false);
      setError('');
    } else if (preselectedCustomer) {
      const fullLabel = preselectedCustomer.managerName
        ? `${preselectedCustomer.name} / ${preselectedCustomer.managerName}`
        : preselectedCustomer.name;
      const primaryPhone = preselectedCustomer.contacts[0]?.phone ?? '';
      setSelectedCustomerId(preselectedCustomer.id);
      setSalesRepName(preselectedCustomer.salesRep || defaultSalesRepName);
      setCustomerName(fullLabel);
      setCustomerPhone(primaryPhone);
      setCustomerStanding(preselectedCustomer.standing);
      setCustomerStandingLabel(preselectedCustomer.financialStatusLabel);
      setDistrict(
        preselectedCustomer.mainBranch || preselectedCustomer.city || 'تهران'
      );
      setAddress(preselectedCustomer.address || '');
      setDeliveryDate(defaultDateKey);
      setDeliverySlot(DELIVERY_SLOTS[2]);
      setNotes('');
      setRows([]);
      setCatalogPickerOpen(false);
      setZeroStockAcknowledged(false);
      setError('');
    } else {
      setSelectedCustomerId('');
      setSalesRepName(defaultSalesRepName);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerStanding('green');
      setCustomerStandingLabel('');
      setDistrict('');
      setAddress('');
      setDeliveryDate(defaultDateKey);
      setDeliverySlot(DELIVERY_SLOTS[2]);
      setNotes('');
      setRows([]);
      setCatalogPickerOpen(false);
      setZeroStockAcknowledged(false);
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingOrder, preselectedCustomer, defaultDateKey, defaultSalesRepName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !catalogPickerOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, catalogPickerOpen]);

  const selectedCustomerRecord = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  // Detect any rows whose selected product currently has 0 stock in inventory
  const zeroStockRowInfo = useMemo(() => {
    const outOfStockNames: string[] = [];
    const byRowId = new Map<string, InventoryItem>();

    for (const row of rows) {
      const matchedInv = inventoryByNormalizedName.get(
        normalizePersian(row.productName)
      );
      if (matchedInv && matchedInv.totalWeight <= 0) {
        byRowId.set(row.rowId, matchedInv);
        if (!outOfStockNames.includes(matchedInv.name)) {
          outOfStockNames.push(matchedInv.name);
        }
      }
    }

    return { byRowId, outOfStockNames };
  }, [rows, inventoryByNormalizedName]);

  const hasZeroStockItems = zeroStockRowInfo.outOfStockNames.length > 0;

  // Reset acknowledgement whenever the set of zero-stock items changes
  const zeroStockKey = zeroStockRowInfo.outOfStockNames.join('|');
  useEffect(() => {
    setZeroStockAcknowledged(false);
  }, [zeroStockKey]);

  const totals = useMemo(() => {
    let totalWeight = 0;
    let totalAmount = 0;
    for (const row of rows) {
      const w = parseFloat(row.requestedWeight);
      const p = parseFloat(row.unitPrice);
      if (Number.isFinite(w) && w > 0) {
        totalWeight += w;
        if (Number.isFinite(p) && p > 0) {
          totalAmount += w * p;
        }
      }
    }
    return { totalWeight, totalAmount };
  }, [rows]);

  const previewFulfillmentType = useMemo(
    () =>
      determineOrderFulfillmentType(
        rows
          .filter((r) => r.productName.trim() !== '')
          .map((r) => ({ productName: r.productName })),
        inventoryItems
      ),
    [rows, inventoryItems]
  );

  const dateOptions = useMemo(() => {
    const exists = weekDays.some((d) => d.dateKey === deliveryDate);
    if (exists) return weekDays;
    return [
      {
        dateKey: deliveryDate,
        weekdayName: 'تاریخ سفارش',
        dateLabel: toPersianDigits(deliveryDate.replace(/-/g, '/')),
        isToday: false,
      },
      ...weekDays,
    ];
  }, [weekDays, deliveryDate]);

  if (!open) return null;

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setError('');
    if (!customerId) return;
    const found = customers.find((c) => c.id === customerId);
    if (!found) return;

    const fullLabel = found.managerName
      ? `${found.name} / ${found.managerName}`
      : found.name;
    const primaryPhone = found.contacts[0]?.phone ?? '';
    setCustomerName(fullLabel);
    setCustomerPhone(primaryPhone);
    setSalesRepName(found.salesRep || defaultSalesRepName);
    setCustomerStanding(found.standing);
    setCustomerStandingLabel(found.financialStatusLabel);
    setDistrict(found.mainBranch || found.city || 'تهران');
    setAddress(found.address || '');
  };

  const handleProductSelect = (
    rowId: string,
    selectedName: string,
    explicitUnitPrice?: number
  ) => {
    setError('');
    const matchedInv = inventoryByNormalizedName.get(
      normalizePersian(selectedName)
    );
    const matchedCatalog = catalogOptions.find(
      (c) => normalizePersian(c.name) === normalizePersian(selectedName)
    );
    const nextPrice =
      explicitUnitPrice ?? matchedInv?.price ?? matchedCatalog?.defaultUnitPrice;

    setRows((prev) =>
      prev.map((row) =>
        row.rowId === rowId
          ? {
              ...row,
              productName: selectedName,
              unitPrice:
                nextPrice !== undefined ? String(nextPrice) : row.unitPrice,
            }
          : row
      )
    );

    // Fire immediate audible + toast alarm whenever a zero-stock product is chosen
    if (matchedInv && matchedInv.totalWeight <= 0) {
      playWarningBeep();
      onNotify?.(
        `هشدار عدم موجودی: ${matchedInv.name}`,
        'موجودی این کالا صفر است. لطفاً به مشتری اعلام شود که تامین این کالا تضمینی نیست و ممکن است سفارش به دلیل عدم موجودی کنسل شود.',
        'آلارم موجودی انبار',
        'danger'
      );
    }
  };

  const handleRowChange = (
    rowId: string,
    field: 'productName' | 'requestedWeight' | 'unitPrice' | 'notes',
    value: string
  ) => {
    setError('');
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, makeEmptyRow(prev.length)]);
  };

  const handleAddFromCatalog = (payload: CatalogPickerAddPayload) => {
    setError('');
    setRows((prev) => {
      const normalizedTarget = normalizePersian(payload.productName);
      const matchIndex = prev.findIndex(
        (r) =>
          normalizePersian(r.productName) === normalizedTarget &&
          Math.round(parseFloat(r.unitPrice)) === payload.unitPrice &&
          (r.notes ?? '').trim() === (payload.notes ?? '').trim()
      );

      if (matchIndex >= 0) {
        return prev.map((row, idx) => {
          if (idx !== matchIndex) return row;
          const prevWeight = parseFloat(row.requestedWeight);
          const mergedWeight = Number(
            ((Number.isFinite(prevWeight) ? prevWeight : 0) + payload.requestedWeight).toFixed(2)
          );
          return {
            ...row,
            requestedWeight: String(mergedWeight),
          };
        });
      }

      return [
        ...prev,
        {
          rowId: `cat-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productName: payload.productName,
          requestedWeight: String(payload.requestedWeight),
          unitPrice: String(payload.unitPrice),
          notes: payload.notes ?? '',
        },
      ];
    });

    const matchedInv =
      payload.inventoryItem ??
      inventoryByNormalizedName.get(normalizePersian(payload.productName));

    if (matchedInv && matchedInv.totalWeight <= 0) {
      playWarningBeep();
      onNotify?.(
        `هشدار عدم موجودی: ${matchedInv.name}`,
        'موجودی این کالا صفر است. لطفاً به مشتری اعلام شود که تامین این کالا تضمینی نیست و ممکن است سفارش به دلیل عدم موجودی کنسل شود.',
        'آلارم موجودی انبار',
        'danger'
      );
    }
  };

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError('لطفاً نام مشتری / طرف حساب را وارد یا انتخاب کنید.');
      return;
    }
    if (!customerPhone.trim()) {
      setError('لطفاً شماره تماس مشتری را وارد کنید.');
      return;
    }
    if (!address.trim()) {
      setError('لطفاً آدرس تحویل سفارش را وارد کنید.');
      return;
    }

    const parsedItems = [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const weight = parseFloat(row.requestedWeight);
      const price = parseFloat(row.unitPrice);
      if (!row.productName.trim()) {
        setError(`لطفاً نام محصول ردیف ${toPersianDigits(i + 1)} را مشخص کنید.`);
        return;
      }
      if (!Number.isFinite(weight) || weight <= 0) {
        setError(
          `لطفاً وزن درخواستی معتبر (بزرگتر از صفر) برای «${row.productName}» وارد کنید.`
        );
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        setError(
          `لطفاً قیمت واحد معتبر (ریال) برای «${row.productName}» وارد کنید.`
        );
        return;
      }
      parsedItems.push({
        productName: row.productName.trim(),
        requestedWeight: Number(weight.toFixed(2)),
        unitPrice: Math.round(price),
        notes: row.notes?.trim() || undefined,
      });
    }

    if (parsedItems.length === 0) {
      setError('لطفاً حداقل یک قلم کالا به فاکتور اضافه کنید.');
      return;
    }

    if (hasZeroStockItems && !zeroStockAcknowledged) {
      playWarningBeep();
      setError(
        `کالای ${zeroStockRowInfo.outOfStockNames.join('، ')} موجودی صفر دارد. پیش از ثبت سفارش، لطفاً تایید کنید که عدم تضمین تامین و احتمال کنسلی به مشتری اعلام شده است.`
      );
      return;
    }

    const payload: CreateOrderInput = {
      customerId: selectedCustomerId || editingOrder?.customerId || undefined,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerStanding,
      customerStandingLabel: customerStandingLabel.trim() || undefined,
      salesRepName: salesRepName.trim() || defaultSalesRepName,
      district: district.trim() || 'تهران',
      address: address.trim(),
      deliveryDate,
      deliverySlot,
      notes: notes.trim(),
      fulfillmentType: determineOrderFulfillmentType(parsedItems, inventoryItems),
      items: parsedItems,
    };

    if (editingOrder) {
      onResubmitOrder(editingOrder.id, payload);
    } else {
      onCreateOrder(payload);
    }
    onClose();
  };

  const isEditing = editingOrder !== null;
  const requiresManagementApproval =
    customerStanding === 'yellow' ||
    customerStanding === 'red' ||
    customerStanding === 'black';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isEditing ? `اصلاح فاکتور سفارش ${editingOrder.code}` : 'ثبت فاکتور جدید'
      }
      className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[840px] rounded-t-2xl sm:rounded-xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92vh]">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0f5864]/10 text-[#0f5864] flex items-center justify-center shrink-0">
              <FilePlus2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-base font-bold text-slate-900 truncate">
                {isEditing
                  ? `اصلاح فاکتور سفارش ${editingOrder.code}`
                  : 'ثبت فاکتور جدید'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                {requiresManagementApproval
                  ? 'به‌دلیل وضعیت اعتباری مشتری، این سفارش ابتدا به صفحه مدیریت ارسال و پس از تایید وارد صف تولید می‌شود.'
                  : 'پس از ثبت نهایی، سفارش بلافاصله در صف آماده‌سازی و توزین بخش تولید قرار می‌گیرد.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-10 h-10 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form
          id="new-invoice-form"
          noValidate
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5"
        >
          {/* If editing a returned_to_sales order, show why it was returned */}
          {editingOrder?.salesReturn && (
            <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-[13px] flex items-start gap-2.5">
              <Undo2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5 leading-relaxed">
                <div className="font-bold text-amber-900">
                  علت برگشت از{' '}
                  {ALL_DEPARTMENT_LABELS[editingOrder.salesReturn.source]} (
                  {editingOrder.salesReturn.timestamp}):
                </div>
                <p>{editingOrder.salesReturn.reason}</p>
              </div>
            </div>
          )}

          {/* Customer Quick Picker */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#0f5864]" />
                اطلاعات طرف حساب و تحویل
              </h3>
              <span className="text-[11px] text-slate-500">
                می‌توانید از فهرست مشتریان انتخاب کنید یا دستی وارد نمایید
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {customers.length > 0 && (
                <div className="sm:col-span-2">
                  <label
                    htmlFor="invoice-customer-picker"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    انتخاب سریع از لیست طرف حساب‌ها (اختیاری)
                  </label>
                  <select
                    id="invoice-customer-picker"
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className="w-full h-10 px-3 text-xs sm:text-[13px] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864] focus:bg-white"
                  >
                    <option value="">— انتخاب از مشتریان ثبت‌شده —</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.managerName ? ` (${c.managerName})` : ''} —{' '}
                        {c.financialStatusLabel}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={customers.length > 0 ? '' : 'sm:col-span-3'}>
                <label
                  htmlFor="invoice-sales-rep"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  کارشناس فروش
                </label>
                <select
                  id="invoice-sales-rep"
                  value={salesRepName}
                  onChange={(e) => setSalesRepName(e.target.value)}
                  className="w-full h-10 px-3 text-xs sm:text-[13px] bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864] focus:bg-white"
                >
                  {Array.from(new Set([defaultSalesRepName, ...SALES_REPS, salesRepName].filter(Boolean))).map(
                    (rep) => (
                      <option key={rep} value={rep}>
                        {rep}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Credit Standing Selector (Auto-filled from Customer Picker or Set Manually) */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-600">
                وضعیت اعتباری مشتری
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STANDING_OPTIONS.map((opt) => {
                  const active = customerStanding === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCustomerStanding(opt.id);
                        if (selectedCustomerRecord?.standing !== opt.id) {
                          setCustomerStandingLabel('');
                        }
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? opt.activeClass
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          active ? opt.dotClass : 'bg-slate-300'
                        }`}
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {requiresManagementApproval && (
              <div
                className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start gap-2 leading-relaxed ${
                  customerStanding === 'yellow'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    customerStanding === 'yellow'
                      ? 'text-amber-600'
                      : 'text-red-600'
                  }`}
                />
                <span>
                  <strong>ارسال به صف تایید مدیریت:</strong> به‌دلیل وضعیت اعتباری{' '}
                  <strong>
                    {customerStanding === 'yellow'
                      ? 'زرد'
                      : customerStanding === 'red'
                        ? 'قرمز'
                        : 'بلک‌لیست'}
                  </strong>
                  {selectedCustomerRecord
                    ? ` (${selectedCustomerRecord.financialStatusLabel})`
                    : ''}
                  ، این سفارش پس از ثبت ابتدا به صفحه <strong>مدیریت</strong>{' '}
                  ارسال می‌شود و تنها پس از تایید مدیریت به بخش تولید خواهد رفت.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="invoice-customer-name"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  نام طرف حساب / مشتری <span className="text-red-500">*</span>
                </label>
                <input
                  id="invoice-customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setError('');
                  }}
                  placeholder="مثلاً: رستوران سنتی الوند / آقای صادقی"
                  className="w-full h-10 px-3 text-sm sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div>
                <label
                  htmlFor="invoice-customer-phone"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  شماره تماس مشتری <span className="text-red-500">*</span>
                </label>
                <input
                  id="invoice-customer-phone"
                  type="tel"
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    setError('');
                  }}
                  placeholder="021-88712405"
                  className="tabular-nums text-left w-full h-10 px-3 text-sm sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div>
                <label
                  htmlFor="invoice-district"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  محدوده جغرافیایی
                </label>
                <input
                  id="invoice-district"
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="مثلاً: سعادت‌آباد / بلوار دریا"
                  className="w-full h-10 px-3 text-sm sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="invoice-date"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    تاریخ ارسال
                  </label>
                  <select
                    id="invoice-date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full h-10 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  >
                    {dateOptions.map((d) => (
                      <option key={d.dateKey} value={d.dateKey}>
                        {d.weekdayName} {d.dateLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="invoice-slot"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    بازه ارسال
                  </label>
                  <select
                    id="invoice-slot"
                    value={deliverySlot}
                    onChange={(e) => setDeliverySlot(e.target.value)}
                    className="w-full h-10 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  >
                    {DELIVERY_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="invoice-address"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  آدرس کامل تحویل <span className="text-red-500">*</span>
                </label>
                <input
                  id="invoice-address"
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setError('');
                  }}
                  placeholder="نشانی دقیق محل تحویل بار..."
                  className="w-full h-10 px-3 text-sm sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="invoice-notes"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  توضیحات برای واحد تولید و ارسال
                </label>
                <textarea
                  id="invoice-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثلاً: بسته‌بندی وکیوم، بار سرخ و تازه، ارسال با ماشین یخچالدار..."
                  className="w-full px-3 py-2 text-sm sm:text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
            </div>
          </div>

          {/* Invoice Product Items */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800">
                اقلام فاکتور ({toPersianDigits(rows.length)} ردیف)
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                  <span>انتخاب از لیست کامل محصولات</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>ردیف دستی</span>
                </button>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-[#0f5864]/35 bg-[#0f5864]/[0.03] text-center space-y-3">
                <p className="text-xs sm:text-[13px] font-semibold text-slate-700">
                  هنوز محصولی به این سفارش اضافه نشده است.
                </p>
                <p className="text-[11px] text-slate-500">
                  لیست کامل محصولات تازه و منجمد را باز کنید، وزن و قیمت فروش هر کالا را وارد کرده و به سفارش اضافه نمایید.
                </p>
                <button
                  type="button"
                  onClick={() => setCatalogPickerOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold transition-colors"
                >
                  <ShoppingCart className="w-4 h-4 shrink-0" />
                  <span>باز کردن لیست کامل محصولات (تازه و منجمد)</span>
                </button>
              </div>
            ) : (
            <div className="space-y-2.5">
              {rows.map((row, idx) => {
                const w = parseFloat(row.requestedWeight);
                const p = parseFloat(row.unitPrice);
                const rowTotal =
                  Number.isFinite(w) && w > 0 && Number.isFinite(p) && p > 0
                    ? w * p
                    : 0;
                const matchedInv = inventoryByNormalizedName.get(
                  normalizePersian(row.productName)
                );
                const isZeroStock = Boolean(
                  matchedInv && matchedInv.totalWeight <= 0
                );
                const hasEmergency = Boolean(matchedInv?.emergencySale?.active);
                const priorityLevel = matchedInv?.salesPriorityLevel ?? null;
                const exceedsMaxRestriction = Boolean(
                  matchedInv?.restriction?.maxOrderKg !== undefined &&
                    Number.isFinite(w) &&
                    w > matchedInv.restriction.maxOrderKg
                );

                return (
                  <div
                    key={row.rowId}
                    className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                      hasEmergency
                        ? 'bg-rose-50/60 border-rose-300 border-r-4 border-r-rose-500'
                        : priorityLevel
                          ? 'bg-amber-50/60 border-amber-300 border-r-4 border-r-amber-500'
                          : isZeroStock
                            ? 'bg-red-50/45 border-red-300'
                            : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <label className="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
                            {hasEmergency && (
                              <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            )}
                            {priorityLevel && (
                              <Flag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            )}
                            <span>محصول ردیف {toPersianDigits(idx + 1)}</span>
                          </label>
                          <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums">
                            {hasEmergency && (
                              <span className="text-rose-700">اورژانسی</span>
                            )}
                            {priorityLevel && (
                              <span className="text-amber-700">
                                اولویت {toPersianDigits(priorityLevel)}
                              </span>
                            )}
                            {matchedInv && (
                              <span
                                className={
                                  isZeroStock ? 'text-red-600' : 'text-emerald-700'
                                }
                              >
                                {isZeroStock
                                  ? 'موجودی: ۰ کیلو (ناموجود)'
                                  : `موجودی: ${formatKgFa(matchedInv.totalWeight)}`}
                              </span>
                            )}
                          </div>
                        </div>
                        <InvoiceProductCombobox
                          value={row.productName}
                          options={catalogOptions}
                          isZeroStock={isZeroStock}
                          onSelect={(name, unitPrice) =>
                            handleProductSelect(row.rowId, name, unitPrice)
                          }
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          وزن (kg)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          value={row.requestedWeight}
                          onChange={(e) =>
                            handleRowChange(
                              row.rowId,
                              'requestedWeight',
                              e.target.value
                            )
                          }
                          className="tabular-nums w-full h-10 px-2.5 text-sm font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          قیمت واحد (ریال / kg)
                        </label>
                        <input
                          type="number"
                          inputMode="numeric"
                          step="1"
                          min="0"
                          value={row.unitPrice}
                          onChange={(e) =>
                            handleRowChange(row.rowId, 'unitPrice', e.target.value)
                          }
                          className="tabular-nums w-full h-10 px-2.5 text-sm font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.rowId)}
                          title="حذف ردیف"
                          aria-label="حذف ردیف"
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-red-600 bg-white border border-red-200 hover:bg-red-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Zero-Stock Inline Alarm Banner for Sales Specialist */}
                    {isZeroStock && (
                      <div
                        role="alert"
                        className="px-3 py-2.5 rounded-lg bg-red-600 text-white text-xs flex items-start gap-2 leading-relaxed shadow-xs"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-200" />
                        <div>
                          <strong className="ml-1">
                            آلارم عدم موجودی ({matchedInv?.name}):
                          </strong>
                          <span>
                            موجودی این کالا در انبار صفر است. به مشتری باید اعلام
                            شود که تامین این کالا تضمینی نیست و ممکن است سفارش به
                            دلیل عدم موجودی کنسل شود.
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Optional Inventory Restriction Hint */}
                    {!isZeroStock &&
                      (exceedsMaxRestriction || matchedInv?.restriction?.note) && (
                        <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[11px] flex items-start gap-1.5 leading-relaxed">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            {exceedsMaxRestriction &&
                              `وزن درخواستی از سقف محدودیت فروش (${formatKgFa(matchedInv!.restriction!.maxOrderKg!)}) بیشتر است. `}
                            {matchedInv?.restriction?.note}
                          </span>
                        </div>
                      )}

                    <div>
                      <input
                        type="text"
                        value={row.notes ?? ''}
                        onChange={(e) =>
                          handleRowChange(row.rowId, 'notes', e.target.value)
                        }
                        placeholder="توضیحات اختصاصی این محصول (اختیاری)..."
                        className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0f5864] placeholder:text-slate-400"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                      <span>جمع مبلغ ردیف {toPersianDigits(idx + 1)}</span>
                      <span className="tabular-nums font-bold text-slate-800">
                        {formatRial(rowTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            )}

            {/* Aggregate Zero-Stock Customer Disclosure Acknowledgement */}
            {hasZeroStockItems && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border-2 border-red-300 space-y-2.5 text-xs text-red-950"
              >
                <div className="flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-red-800">
                      هشدار مهم ثبت سفارش با کالای ناموجود (
                      {zeroStockRowInfo.outOfStockNames.join('، ')})
                    </div>
                    <p className="mt-0.5 text-red-900">
                      موجودی این کالا در صفحه موجودی اقلام صفر است. حتماً پیش از
                      ثبت نهایی به مشتری اعلام کنید که تامین این کالا تضمینی نیست
                      و ممکن است سفارش به دلیل عدم موجودی کنسل شود.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 pt-2 border-t border-red-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={zeroStockAcknowledged}
                    onChange={(e) => {
                      setZeroStockAcknowledged(e.target.checked);
                      if (e.target.checked) setError('');
                    }}
                    className="mt-0.5 w-4 h-4 accent-red-600 rounded shrink-0"
                  />
                  <span className="font-bold text-red-900 leading-relaxed">
                    تایید می‌کنم به مشتری اعلام شد که تامین کالای ناموجود تضمینی
                    نیست و احتمال کنسل شدن سفارش به دلیل عدم موجودی وجود دارد.
                  </span>
                </label>
              </div>
            )}

            {/* Live Invoice Summary Strip */}
            <div className="px-4 py-3 rounded-xl bg-[#0f5864]/8 border border-[#0f5864]/20 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px]">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-slate-700">
                <span>
                  مجموع وزن درخواستی:{' '}
                  <strong className="tabular-nums text-slate-900">
                    {formatWeight(Number(totals.totalWeight.toFixed(2)))}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  تعداد اقلام:{' '}
                  <strong className="tabular-nums text-slate-900">
                    {toPersianDigits(rows.length)}
                  </strong>
                </span>
                {rows.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-600">
                        نوع ثبت سفارش:
                      </span>
                      <OrderFulfillmentBadge type={previewFulfillmentType} size="xs" />
                    </span>
                  </>
                )}
              </div>
              <div className="font-bold text-[#0f5864] tabular-nums text-sm">
                جمع کل فاکتور: {formatRial(totals.totalAmount)}
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 sm:px-6 pt-3.5 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pb-modal-safe shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 text-sm sm:text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            انصراف
          </button>
          <button
            type="submit"
            form="new-invoice-form"
            className={`w-full sm:w-auto min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-2 text-sm sm:text-xs font-bold text-white rounded-xl sm:rounded-lg transition-colors whitespace-nowrap ${
              requiresManagementApproval
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#0f5864] hover:bg-[#0b434d]'
            }`}
          >
            <Send className="w-4 h-4 shrink-0" />
            {requiresManagementApproval
              ? isEditing
                ? 'ذخیره اصلاحات و ارسال به تایید مدیریت'
                : 'ثبت فاکتور و ارسال به تایید مدیریت'
              : isEditing
                ? 'ذخیره اصلاحات و ارسال مجدد به تولید'
                : 'ثبت فاکتور و ارسال به تولید'}
          </button>
        </div>
      </div>

      {/* Full Product Catalog Picker Popup (Fresh / Frozen Tabs) */}
      <ProductCatalogPickerModal
        open={catalogPickerOpen}
        inventoryItems={inventoryItems}
        existingRows={rows}
        onAddProduct={handleAddFromCatalog}
        onRemoveRow={handleRemoveRow}
        onUpdateRowNote={(rowId, noteVal) =>
          handleRowChange(rowId, 'notes', noteVal)
        }
        orderNotes={notes}
        onOrderNotesChange={setNotes}
        onClose={() => setCatalogPickerOpen(false)}
      />
    </div>
  );
};
