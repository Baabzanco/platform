import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Eye,
  FileText,
  Flag,
  Flame,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { PRODUCT_CATALOG } from '../../data/initialOrders';
import { CustomerRecord } from '../../types/customer';
import { InventoryItem } from '../../types/inventory';
import {
  CreateInPersonSaleInput,
  UploadedDocumentPhoto,
} from '../../types/order';
import { formatRial, formatWeight } from '../../utils/formatters';
import { processDocumentImageFile } from '../../utils/imageUpload';
import { CalendarDayInfo, toPersianDigits } from '../../utils/jalaliCalendar';
import {
  CatalogPickerAddPayload,
  ProductCatalogPickerModal,
} from './ProductCatalogPickerModal';

interface NewInPersonSaleModalProps {
  open: boolean;
  defaultDateKey: string;
  weekDays?: CalendarDayInfo[];
  inventoryItems?: InventoryItem[];
  customers?: CustomerRecord[];
  preselectedCustomer?: CustomerRecord | null;
  onClose: () => void;
  onCreateSale: (input: CreateInPersonSaleInput) => void;
}

interface DraftSaleItem {
  id: string;
  productName: string;
  weight: string;
  unitPrice: string;
}

const QUICK_PAYMENT_METHODS = [
  'کارت‌خوان حضوری',
  'کارت به کارت',
  'نقدی',
  'حواله بانکی',
  'چک صیادی',
];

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

function formatKgFa(val: number): string {
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(val)} کیلو`;
}

interface CatalogOption {
  name: string;
  group?: string;
  defaultUnitPrice: number;
  stockWeight: number | null;
  inventoryItem?: InventoryItem;
}

interface SearchableProductInputProps {
  value: string;
  options: CatalogOption[];
  isZeroStock: boolean;
  placeholder?: string;
  onChange: (name: string, defaultUnitPrice?: number) => void;
}

const SearchableProductInput: React.FC<SearchableProductInputProps> = ({
  value,
  options,
  isZeroStock,
  placeholder = 'جستجو یا انتخاب محصول...',
  onChange,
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

  const normalizedQuery = normalizePersianSearch(value);

  const filteredOptions = useMemo(() => {
    if (!isTyping || !normalizedQuery) return options;
    return options.filter(
      (opt) =>
        normalizePersianSearch(opt.name).includes(normalizedQuery) ||
        (opt.group && normalizePersianSearch(opt.group).includes(normalizedQuery))
    );
  }, [options, isTyping, normalizedQuery]);

  const exactMatchExists = useMemo(
    () =>
      Boolean(normalizedQuery) &&
      options.some((opt) => normalizePersianSearch(opt.name) === normalizedQuery),
    [options, normalizedQuery]
  );

  const handleSelectCatalog = (opt: CatalogOption) => {
    onChange(opt.name, opt.defaultUnitPrice);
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
        handleSelectCatalog(target);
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
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setIsTyping(false);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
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
                onChange('');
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
              const isSelected = normalizePersianSearch(opt.name) === normalizedQuery;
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
                  onClick={() => handleSelectCatalog(opt)}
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
                onChange(value.trim());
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

export const NewInPersonSaleModal: React.FC<NewInPersonSaleModalProps> = ({
  open,
  defaultDateKey,
  inventoryItems = [],
  customers = [],
  preselectedCustomer = null,
  onClose,
  onCreateSale,
}) => {
  const invoiceInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const customerDropdownRef = useRef<HTMLDivElement>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | undefined>(
    undefined
  );
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [items, setItems] = useState<DraftSaleItem[]>([]);
  const [catalogPickerOpen, setCatalogPickerOpen] = useState(false);

  const [invoicePhoto, setInvoicePhoto] = useState<UploadedDocumentPhoto | null>(
    null
  );
  const [paymentReceiptPhoto, setPaymentReceiptPhoto] =
    useState<UploadedDocumentPhoto | null>(null);
  const [uploadingType, setUploadingType] = useState<
    'invoice' | 'paymentReceipt' | null
  >(null);
  const [uploadError, setUploadError] = useState('');
  const [error, setError] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<{
    title: string;
    photo: UploadedDocumentPhoto;
  } | null>(null);

  const catalogOptions = useMemo<CatalogOption[]>(() => {
    const map = new Map<string, CatalogOption>();
    for (const inv of inventoryItems) {
      map.set(normalizePersianSearch(inv.name), {
        name: inv.name,
        group: inv.group,
        defaultUnitPrice: inv.price,
        stockWeight: inv.totalWeight,
        inventoryItem: inv,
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

  const inventoryByNormalizedName = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const inv of inventoryItems) {
      map.set(normalizePersianSearch(inv.name), inv);
    }
    return map;
  }, [inventoryItems]);

  const createDraftItem = (index: number): DraftSaleItem => {
    const inStockOptions = catalogOptions.filter(
      (opt) => opt.stockWeight === null || opt.stockWeight > 0
    );
    const pool = inStockOptions.length > 0 ? inStockOptions : catalogOptions;
    const defaultProd = pool[index % pool.length] ?? PRODUCT_CATALOG[0];
    return {
      id: `inperson-row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      productName: defaultProd.name,
      weight: '10',
      unitPrice: String(defaultProd.defaultUnitPrice),
    };
  };

  useEffect(() => {
    if (!open) return;
    if (preselectedCustomer) {
      setSelectedCustomerId(preselectedCustomer.id);
      setCustomerName(preselectedCustomer.name);
      setCustomerPhone(preselectedCustomer.contacts[0]?.phone || '');
    } else {
      setSelectedCustomerId(undefined);
      setCustomerName('');
      setCustomerPhone('');
    }
    setCustomerDropdownOpen(false);
    setPaymentMethod('');
    setItems([]);
    setCatalogPickerOpen(false);
    setInvoicePhoto(null);
    setPaymentReceiptPhoto(null);
    setUploadingType(null);
    setUploadError('');
    setError('');
    setPreviewPhoto(null);
  }, [open, defaultDateKey, preselectedCustomer]);

  useEffect(() => {
    if (!customerDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(e.target as Node)
      ) {
        setCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [customerDropdownOpen]);

  const matchingCustomers = useMemo(() => {
    const q = normalizePersianSearch(customerName);
    const qDigits = normalizePhoneDigits(customerName);
    const list = !q
      ? customers
      : customers.filter((c) => {
          const nameMatch = normalizePersianSearch(c.name).includes(q);
          const mgrMatch = normalizePersianSearch(c.managerName).includes(q);
          const codeMatch = c.accountCode.includes(qDigits || q);
          const phoneMatch =
            Boolean(qDigits) &&
            c.contacts.some((cnt) =>
              normalizePhoneDigits(cnt.phone).includes(qDigits)
            );
          return nameMatch || mgrMatch || codeMatch || phoneMatch;
        });
    return list.slice(0, 8);
  }, [customers, customerName]);

  const matchedExistingCustomer = useMemo(() => {
    if (selectedCustomerId) {
      return customers.find((c) => c.id === selectedCustomerId) ?? null;
    }
    const normName = normalizePersianSearch(customerName);
    const digits = normalizePhoneDigits(customerPhone);
    if (!normName && !digits) return null;
    return (
      customers.find((c) => {
        if (normName && normalizePersianSearch(c.name) === normName) return true;
        if (
          digits &&
          digits.length >= 7 &&
          c.contacts.some(
            (cnt) => normalizePhoneDigits(cnt.phone) === digits
          )
        ) {
          return true;
        }
        return false;
      }) ?? null
    );
  }, [customers, selectedCustomerId, customerName, customerPhone]);

  useEffect(() => {
    if (!open || catalogPickerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (previewPhoto) {
          setPreviewPhoto(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, catalogPickerOpen, previewPhoto, onClose]);

  const parsedSummary = useMemo(() => {
    let totalWeight = 0;
    let totalRial = 0;
    let validCount = 0;
    for (const row of items) {
      const name = row.productName.trim();
      const w = parseFloat(row.weight);
      const p = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);
      if (name && Number.isFinite(w) && w > 0 && Number.isFinite(p) && p > 0) {
        validCount += 1;
        totalWeight += w;
        totalRial += Math.round(w * p);
      }
    }
    return { totalWeight, totalRial, validCount };
  }, [items]);

  const readyToSubmit =
    Boolean(customerName.trim()) &&
    Boolean(paymentMethod.trim()) &&
    parsedSummary.validCount > 0;

  if (!open) return null;

  const handleProductChange = (
    rowId: string,
    selectedName: string,
    defaultUnitPrice?: number
  ) => {
    const matchedOption =
      defaultUnitPrice !== undefined
        ? { defaultUnitPrice }
        : catalogOptions.find(
            (p) =>
              normalizePersianSearch(p.name) ===
              normalizePersianSearch(selectedName)
          );
    setItems((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              productName: selectedName,
              unitPrice: matchedOption
                ? String(matchedOption.defaultUnitPrice)
                : row.unitPrice,
            }
          : row
      )
    );
    setError('');
  };

  const handleItemField = (
    rowId: string,
    field: 'weight' | 'unitPrice',
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
    setError('');
  };

  const handleAddRow = () => {
    setItems((prev) => [...prev, createDraftItem(prev.length)]);
  };

  const handleAddFromCatalog = (payload: CatalogPickerAddPayload) => {
    setError('');
    setItems((prev) => {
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
            ((Number.isFinite(prevWeight) ? prevWeight : 0) + payload.requestedWeight).toFixed(2)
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
          id: `inperson-cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productName: payload.productName,
          weight: String(payload.requestedWeight),
          unitPrice: String(payload.unitPrice),
        },
      ];
    });
  };

  const handleRemoveRow = (rowId: string) => {
    setItems((prev) => prev.filter((row) => row.id !== rowId));
  };

  const handleFileChange = async (
    docType: 'invoice' | 'paymentReceipt',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('لطفاً یک فایل تصویری معتبر (عکس) انتخاب یا ثبت کنید.');
      return;
    }

    setUploadError('');
    setError('');
    setUploadingType(docType);
    try {
      const processed = await processDocumentImageFile(file);
      if (docType === 'invoice') {
        setInvoicePhoto(processed);
      } else {
        setPaymentReceiptPhoto(processed);
      }
    } catch {
      setUploadError('خطا در خواندن تصویر انتخاب‌شده. لطفاً مجدداً تلاش کنید.');
    } finally {
      setUploadingType(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      setError('لطفاً نام مشتری را به‌صورت دستی وارد کنید.');
      return;
    }
    if (!paymentMethod.trim()) {
      setError('لطفاً نحوه خرید و پرداخت را به‌صورت دستی وارد کنید.');
      return;
    }

    if (items.length === 0) {
      setError('لطفاً حداقل یک قلم کالا از لیست محصولات اضافه کنید.');
      return;
    }

    const validItems: CreateInPersonSaleInput['items'] = [];
    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      const name = row.productName.trim();
      const weight = parseFloat(row.weight);
      const unitPrice = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);

      if (!name) {
        setError(`لطفاً نام محصول ردیف ${toPersianDigits(i + 1)} را مشخص کنید.`);
        return;
      }
      if (!Number.isFinite(weight) || weight <= 0) {
        setError(
          `لطفاً وزن معتبر (بیشتر از صفر) برای «${name}» وارد کنید.`
        );
        return;
      }
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        setError(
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

    onCreateSale({
      customerId: matchedExistingCustomer?.id ?? selectedCustomerId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || undefined,
      paymentMethod: paymentMethod.trim(),
      deliveryDate: defaultDateKey,
      invoicePhoto: invoicePhoto ?? undefined,
      paymentReceiptPhoto: paymentReceiptPhoto ?? undefined,
      items: validItems,
    });
    onClose();
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ثبت فروش حضوری جدید"
        className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1.5px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white w-full max-w-[780px] rounded-t-2xl sm:rounded-xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92vh]">
          {/* Mobile Handle */}
          <div className="sm:hidden pt-2 pb-1 flex justify-center bg-slate-50 shrink-0">
            <span className="w-10 h-1.5 rounded-full bg-slate-300" />
          </div>

          {/* Header */}
          <div className="px-4 sm:px-5 py-3.5 bg-[#0f5864] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold leading-snug truncate">
                  ثبت سفارش فروش حضوری جدید
                </h2>
                <p className="text-[11px] text-white/85 truncate">
                  فقط در بخش فروش حضوری و بخش صدور فاکتور نمایش داده می‌شود
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن فرم فروش حضوری"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <form
            id="new-inperson-sale-form"
            onSubmit={handleSubmit}
            className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-5"
          >
            {/* Section 1: Manual Customer & Purchase Method */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#0f5864]" />
                  ۱. مشخصات مشتری / طرف حساب و نحوه خرید
                </h3>
                <span className="text-[11px] text-slate-500">
                  موارد ستاره‌دار الزامی است
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div ref={customerDropdownRef} className="relative">
                  <label
                    htmlFor="inperson-customer-name"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    نام مشتری / جستجو در طرف حساب‌ها{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="inperson-customer-name"
                      type="text"
                      value={customerName}
                      onFocus={() => setCustomerDropdownOpen(true)}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        setSelectedCustomerId(undefined);
                        setCustomerDropdownOpen(true);
                        setError('');
                      }}
                      placeholder="نام یا شماره مشتری را وارد یا جستجو کنید..."
                      className="w-full h-11 sm:h-10 pr-9 pl-8 text-sm sm:text-xs bg-white border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/20 focus:border-[#0f5864]"
                    />
                    {customerName && (
                      <button
                        type="button"
                        aria-label="پاک کردن نام مشتری"
                        onClick={() => {
                          setCustomerName('');
                          setCustomerPhone('');
                          setSelectedCustomerId(undefined);
                          setCustomerDropdownOpen(true);
                        }}
                        className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute left-2 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {customerDropdownOpen && matchingCustomers.length > 0 && (
                    <div className="absolute z-30 mt-1 w-full max-h-52 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl py-1">
                      <div className="px-3 py-1 text-[10px] font-bold text-slate-400 border-b border-slate-100">
                        انتخاب از لیست طرف حساب‌ها (سفارش مجدد)
                      </div>
                      {matchingCustomers.map((cust) => {
                        const phone = cust.contacts[0]?.phone || '';
                        const isPicked = matchedExistingCustomer?.id === cust.id;
                        return (
                          <button
                            key={cust.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setSelectedCustomerId(cust.id);
                              setCustomerName(cust.name);
                              if (phone) setCustomerPhone(phone);
                              setCustomerDropdownOpen(false);
                              setError('');
                            }}
                            className={`w-full px-3 py-2 text-right text-xs flex items-center justify-between gap-2 transition-colors ${
                              isPicked
                                ? 'bg-[#0f5864]/10 text-[#0f5864]'
                                : 'text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate">{cust.name}</div>
                              <div className="text-[10px] text-slate-500 truncate">
                                کد حساب: {toPersianDigits(cust.accountCode)} ·{' '}
                                {cust.businessType}
                              </div>
                            </div>
                            {phone && (
                              <span
                                dir="ltr"
                                className="tabular-nums text-[11px] font-semibold text-slate-600 shrink-0"
                              >
                                {phone}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {customerName.trim() && (
                    <p
                      className={`mt-1 text-[11px] font-medium flex items-center gap-1 ${
                        matchedExistingCustomer
                          ? 'text-emerald-700'
                          : 'text-[#0f5864]'
                      }`}
                    >
                      {matchedExistingCustomer ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            متصل به طرف حساب «{matchedExistingCustomer.name}» (کد{' '}
                            {toPersianDigits(matchedExistingCustomer.accountCode)})
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            پس از ثبت سفارش، این شخص خودکار به لیست طرف حساب‌ها اضافه می‌شود.
                          </span>
                        </>
                      )}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="inperson-customer-phone"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    شماره تماس مشتری{' '}
                    <span className="font-normal text-slate-400">
                      (برای ثبت در طرف حساب‌ها)
                    </span>
                  </label>
                  <input
                    id="inperson-customer-phone"
                    type="tel"
                    dir="ltr"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0912-000-0000"
                    className="w-full h-11 sm:h-10 px-3.5 text-sm sm:text-xs text-left tabular-nums bg-white border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/20 focus:border-[#0f5864]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-2">
                  <label
                    htmlFor="inperson-payment-method"
                    className="block text-xs font-bold text-slate-700"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[#0f5864]" />
                      نحوه خرید / پرداخت (دستی){' '}
                      <span className="text-red-600">*</span>
                    </span>
                  </label>
                  <input
                    id="inperson-payment-method"
                    type="text"
                    value={paymentMethod}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value);
                      setError('');
                    }}
                    placeholder="نحوه خرید و تسویه را دستی وارد کنید (مثلاً: کارت‌خوان حضوری، کارت به کارت، نقدی، چک صیادی...)"
                    className="w-full h-11 sm:h-10 px-3.5 text-sm sm:text-xs bg-white border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f5864]/20 focus:border-[#0f5864]"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 ml-1">
                      انتخاب سریع:
                    </span>
                    {QUICK_PAYMENT_METHODS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(preset);
                          setError('');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                          paymentMethod === preset
                            ? 'bg-[#0f5864] text-white border-[#0f5864]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0f5864] hover:text-[#0f5864]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </section>

            {/* Section 2: Items */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#0f5864]" />
                  <span>
                    ۲. اقلام و وزن فروش حضوری ({toPersianDigits(items.length)} ردیف)
                  </span>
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

              {items.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#0f5864]/35 bg-[#0f5864]/[0.03] text-center space-y-3">
                  <p className="text-xs sm:text-[13px] font-semibold text-slate-700">
                    هنوز محصولی به این فروش حضوری اضافه نشده است.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    لیست کامل محصولات تازه و منجمد را باز کنید، وزن و قیمت فروش هر کالا را وارد کرده و به فاکتور اضافه نمایید.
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
                  {items.map((row, idx) => {
                    const w = parseFloat(row.weight);
                    const p = parseInt(row.unitPrice.replace(/[^\d]/g, ''), 10);
                    const rowTotal =
                      Number.isFinite(w) && w > 0 && Number.isFinite(p) && p > 0
                        ? Math.round(w * p)
                        : 0;
                    const matchedInv = inventoryByNormalizedName.get(
                      normalizePersianSearch(row.productName)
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
                        key={row.id}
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
                            <SearchableProductInput
                              value={row.productName}
                              options={catalogOptions}
                              isZeroStock={isZeroStock}
                              onChange={(name, defaultPrice) =>
                                handleProductChange(row.id, name, defaultPrice)
                              }
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              وزن (kg)
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              inputMode="decimal"
                              value={row.weight}
                              onChange={(e) =>
                                handleItemField(row.id, 'weight', e.target.value)
                              }
                              placeholder="مثلاً 12.5"
                              className="tabular-nums w-full h-10 px-2.5 text-sm font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                            />
                          </div>

                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              قیمت واحد (ریال / kg)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              value={row.unitPrice}
                              onChange={(e) =>
                                handleItemField(
                                  row.id,
                                  'unitPrice',
                                  e.target.value
                                )
                              }
                              className="tabular-nums w-full h-10 px-2.5 text-sm font-bold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                            />
                          </div>

                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              title="حذف ردیف"
                              aria-label="حذف ردیف کالا"
                              className="w-10 h-10 rounded-lg flex items-center justify-center text-red-600 bg-white border border-red-200 hover:bg-red-600 hover:text-white transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isZeroStock && (
                          <div
                            role="alert"
                            className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[11px] flex items-start gap-2 leading-relaxed"
                          >
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                            <span>
                              موجودی ثبت‌شده این کالا در انبار صفر است؛ در صورت تحویل از موجودی فیزیکی شعبه، وزن و قیمت نهایی را بررسی کنید.
                            </span>
                          </div>
                        )}

                        {!isZeroStock &&
                          (exceedsMaxRestriction || matchedInv?.restriction?.note) && (
                            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[11px] flex items-start gap-1.5 leading-relaxed">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span>
                                {exceedsMaxRestriction
                                  ? `محدودیت فروش: سقف مجاز برای این کالا ${formatKgFa(
                                      matchedInv!.restriction!.maxOrderKg!
                                    )} است.`
                                  : matchedInv?.restriction?.note}
                              </span>
                            </div>
                          )}

                        {rowTotal > 0 && (
                          <div className="text-[11px] text-slate-600 tabular-nums flex justify-end">
                            جمع ردیف:{' '}
                            <strong className="text-[#0f5864] mr-1">
                              {formatRial(rowTotal)}
                            </strong>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Totals Strip */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-100/90 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-slate-600">
                  مجموع وزن:{' '}
                  <strong className="text-slate-900">
                    {formatWeight(Number(parsedSummary.totalWeight.toFixed(2)))}
                  </strong>
                  {' · '}
                  تعداد اقلام معتبر:{' '}
                  <strong className="text-slate-900">
                    {toPersianDigits(parsedSummary.validCount)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  جمع کل فاکتور:{' '}
                  <strong className="text-[#0f5864] text-sm">
                    {formatRial(parsedSummary.totalRial)}
                  </strong>
                </span>
              </div>
            </section>

            {/* Section 3: Optional Invoice & Payment Receipt Photos */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#0f5864]" />
                  <span>
                    ۳. ثبت عکس فاکتور و رسید پرداخت{' '}
                    <span className="font-normal text-slate-400">(اختیاری)</span>
                  </span>
                </h3>
                <span className="text-[11px] text-slate-500">
                  در صورت نیاز می‌توانید عکس فاکتور یا رسید پرداخت را ضمیمه کنید
                </span>
              </div>

              {uploadError && (
                <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {/* Hidden file inputs */}
              <input
                ref={invoiceInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleFileChange('invoice', e)}
                className="hidden"
              />
              <input
                ref={receiptInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleFileChange('paymentReceipt', e)}
                className="hidden"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Photo 1: Invoice Photo */}
                <div
                  className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                    invoicePhoto
                      ? 'bg-emerald-50/40 border-emerald-300'
                      : 'bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#0f5864]" />
                      ۱. عکس فاکتور
                    </span>
                    {invoicePhoto ? (
                      <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        بارگذاری شد
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400">
                        اختیاری
                      </span>
                    )}
                  </div>

                  {invoicePhoto ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: 'پیش‌نمایش عکس فاکتور',
                            photo: invoicePhoto,
                          })
                        }
                        className="group relative block w-full h-36 rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={invoicePhoto.dataUrl}
                          alt="عکس فاکتور فروش حضوری"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                          <span className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                            <Eye className="w-3.5 h-3.5" />
                            بزرگ‌نمایی
                          </span>
                        </span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => invoiceInputRef.current?.click()}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          تغییر عکس
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoicePhoto(null)}
                          aria-label="حذف عکس فاکتور"
                          className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingType === 'invoice'}
                      onClick={() => invoiceInputRef.current?.click()}
                      className="w-full min-h-[120px] rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0f5864] hover:bg-white bg-white/60 flex flex-col items-center justify-center gap-2 px-3 py-4 text-center transition-colors"
                    >
                      <Camera className="w-6 h-6 text-[#0f5864]" />
                      <span className="text-xs font-bold text-slate-800">
                        {uploadingType === 'invoice'
                          ? 'در حال پردازش تصویر...'
                          : 'انتخاب یا گرفتن عکس فاکتور'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        فرمت تصویر (JPG / PNG)
                      </span>
                    </button>
                  )}
                </div>

                {/* Photo 2: Payment Receipt Photo */}
                <div
                  className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
                    paymentReceiptPhoto
                      ? 'bg-emerald-50/40 border-emerald-300'
                      : 'bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-[#0f5864]" />
                      ۲. عکس رسید پرداخت
                    </span>
                    {paymentReceiptPhoto ? (
                      <span className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        بارگذاری شد
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400">
                        اختیاری
                      </span>
                    )}
                  </div>

                  {paymentReceiptPhoto ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewPhoto({
                            title: 'پیش‌نمایش عکس رسید پرداخت',
                            photo: paymentReceiptPhoto,
                          })
                        }
                        className="group relative block w-full h-36 rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                      >
                        <img
                          src={paymentReceiptPhoto.dataUrl}
                          alt="عکس رسید پرداخت فروش حضوری"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                          <span className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                            <Eye className="w-3.5 h-3.5" />
                            بزرگ‌نمایی
                          </span>
                        </span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => receiptInputRef.current?.click()}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          تغییر عکس
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentReceiptPhoto(null)}
                          aria-label="حذف عکس رسید پرداخت"
                          className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingType === 'paymentReceipt'}
                      onClick={() => receiptInputRef.current?.click()}
                      className="w-full min-h-[120px] rounded-xl border-2 border-dashed border-slate-300 hover:border-[#0f5864] hover:bg-white bg-white/60 flex flex-col items-center justify-center gap-2 px-3 py-4 text-center transition-colors"
                    >
                      <Camera className="w-6 h-6 text-[#0f5864]" />
                      <span className="text-xs font-bold text-slate-800">
                        {uploadingType === 'paymentReceipt'
                          ? 'در حال پردازش تصویر...'
                          : 'انتخاب یا گرفتن عکس رسید پرداخت'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        رسید کارت‌خوان، فیش واریز یا چک
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </form>

          {/* Sticky Footer */}
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 pb-modal-safe shrink-0">
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-100 transition-colors"
              >
                انصراف
              </button>

              <button
                type="submit"
                form="new-inperson-sale-form"
                disabled={!readyToSubmit}
                className="w-full sm:w-auto min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                ثبت فروش حضوری و ارسال به صدور فاکتور
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Image Zoom Preview */}
      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewPhoto.title}
          className="no-print fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl sm:rounded-xl max-w-3xl w-full max-h-[90dvh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-900">
                {previewPhoto.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="بستن پیش‌نمایش"
                className="w-9 h-9 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-4 bg-slate-900 flex items-center justify-center overflow-auto">
              <img
                src={previewPhoto.photo.dataUrl}
                alt={previewPhoto.title}
                className="max-h-[75dvh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}

      <ProductCatalogPickerModal
        open={catalogPickerOpen}
        inventoryItems={inventoryItems}
        existingRows={items.map((r) => ({
          rowId: r.id,
          productName: r.productName,
          requestedWeight: r.weight,
          unitPrice: r.unitPrice,
        }))}
        onAddProduct={handleAddFromCatalog}
        onRemoveRow={handleRemoveRow}
        onClose={() => setCatalogPickerOpen(false)}
      />
    </>
  );
};
