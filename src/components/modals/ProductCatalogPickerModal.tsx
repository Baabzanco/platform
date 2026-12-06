import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Flag,
  Flame,
  Plus,
  Search,
  ShoppingCart,
  Snowflake,
  X,
} from 'lucide-react';
import { INVENTORY_CATEGORY_TABS } from '../../data/initialInventory';
import { InventoryItem } from '../../types/inventory';
import { formatRial } from '../../utils/formatters';
import { toPersianDigits } from '../../utils/jalaliCalendar';

export interface CatalogPickerAddPayload {
  productName: string;
  requestedWeight: number;
  unitPrice: number;
  inventoryItem?: InventoryItem;
}

interface ExistingOrderRowSummary {
  productName: string;
  requestedWeight: string;
  unitPrice: string;
}

interface ProductCatalogPickerModalProps {
  open: boolean;
  inventoryItems: InventoryItem[];
  existingRows: ExistingOrderRowSummary[];
  onAddProduct: (payload: CatalogPickerAddPayload) => void;
  onClose: () => void;
}

interface ProductRowDraft {
  weight: string;
  price: string;
}

type CatalogTempTab = 'fresh' | 'frozen';

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function parseFlexibleNumber(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫/]/g, '.')
    .replace(/[٬,\s]/g, '');
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

function isFrozenItem(item: InventoryItem): boolean {
  return (
    Boolean(item.isFrozenVariant) ||
    normalizePersian(item.group).includes('منجمد') ||
    normalizePersian(item.name).includes('منجمد')
  );
}

function formatKgFa(val: number): string {
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(val)} کیلو`;
}

export const ProductCatalogPickerModal: React.FC<ProductCatalogPickerModalProps> = ({
  open,
  inventoryItems,
  existingRows,
  onAddProduct,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogTempTab>('fresh');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('همه اقلام');
  const [drafts, setDrafts] = useState<Record<string, ProductRowDraft>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose]);

  const { freshItems, frozenItems } = useMemo(() => {
    const fresh: InventoryItem[] = [];
    const frozen: InventoryItem[] = [];
    for (const item of inventoryItems) {
      if (isFrozenItem(item)) {
        frozen.push(item);
      } else {
        fresh.push(item);
      }
    }
    return { freshItems: fresh, frozenItems: frozen };
  }, [inventoryItems]);

  const tabItems = activeTab === 'fresh' ? freshItems : frozenItems;

  const filteredItems = useMemo(() => {
    const q = normalizePersian(searchQuery);
    return tabItems.filter((item) => {
      if (selectedCategory !== 'همه اقلام') {
        const matchesCat =
          item.categories.includes(selectedCategory) ||
          normalizePersian(item.group).includes(normalizePersian(selectedCategory)) ||
          normalizePersian(item.name).includes(normalizePersian(selectedCategory));
        if (!matchesCat) return false;
      }

      if (!q) return true;
      return (
        normalizePersian(item.name).includes(q) ||
        normalizePersian(item.group).includes(q) ||
        item.categories.some((c) => normalizePersian(c).includes(q))
      );
    });
  }, [tabItems, searchQuery, selectedCategory]);

  // Track already-added weights per normalized product name in the parent invoice
  const existingWeightByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of existingRows) {
      const key = normalizePersian(row.productName);
      if (!key) continue;
      const w = parseFlexibleNumber(row.requestedWeight);
      if (Number.isFinite(w) && w > 0) {
        map.set(key, Number(((map.get(key) ?? 0) + w).toFixed(2)));
      }
    }
    return map;
  }, [existingRows]);

  const addedRowsCount = useMemo(
    () => existingRows.filter((r) => r.productName.trim() !== '').length,
    [existingRows]
  );

  if (!open) return null;

  const getDefaultPrice = (item: InventoryItem): number => {
    if (item.emergencySale?.active && item.emergencySale.specialPrice) {
      return item.emergencySale.specialPrice;
    }
    return item.price;
  };

  const getDraft = (item: InventoryItem): ProductRowDraft => {
    return (
      drafts[item.id] ?? {
        weight: '',
        price: String(getDefaultPrice(item)),
      }
    );
  };

  const setDraftField = (
    item: InventoryItem,
    field: keyof ProductRowDraft,
    value: string
  ) => {
    setDrafts((prev) => {
      const current = prev[item.id] ?? {
        weight: '',
        price: String(getDefaultPrice(item)),
      };
      return {
        ...prev,
        [item.id]: {
          ...current,
          [field]: value,
        },
      };
    });
    if (rowErrors[item.id]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleAddItem = (item: InventoryItem) => {
    const draft = getDraft(item);
    const weight = parseFlexibleNumber(draft.weight);
    const price = parseFlexibleNumber(draft.price);

    if (!draft.weight.trim() || !Number.isFinite(weight) || weight <= 0) {
      setRowErrors((prev) => ({
        ...prev,
        [item.id]: 'لطفاً وزن معتبر (بزرگ‌تر از صفر) وارد کنید.',
      }));
      return;
    }

    if (!draft.price.trim() || !Number.isFinite(price) || price <= 0) {
      setRowErrors((prev) => ({
        ...prev,
        [item.id]: 'لطفاً قیمت فروش معتبر (ریال) وارد کنید.',
      }));
      return;
    }

    onAddProduct({
      productName: item.name,
      requestedWeight: Number(weight.toFixed(2)),
      unitPrice: Math.round(price),
      inventoryItem: item,
    });

    // Clear entered weight while keeping user's edited price for fast repeat adds
    setDrafts((prev) => ({
      ...prev,
      [item.id]: {
        weight: '',
        price: String(Math.round(price)),
      },
    }));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1300);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="لیست کامل محصولات برای افزودن به سفارش"
      className="no-print fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[980px] rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0f5864]/10 text-[#0f5864] flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                لیست کامل محصولات — افزودن به سفارش
              </h2>
              <p className="text-[11px] text-slate-500">
                وزن و قیمت فروش دلخواه هر محصول را وارد کنید و روی «افزودن به سفارش» بزنید
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن لیست محصولات"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Fresh / Frozen Two-Tab Switcher + Search + Categories */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-white space-y-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Two Separate Tabs: Fresh vs Frozen */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl shrink-0 sm:w-[320px]">
              <button
                type="button"
                onClick={() => setActiveTab('fresh')}
                className={`h-10 px-3 rounded-lg text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'fresh'
                    ? 'bg-[#0f5864] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <span>محصولات تازه</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    activeTab === 'fresh' ? 'text-white/85' : 'text-slate-500'
                  }`}
                >
                  ({toPersianDigits(freshItems.length)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('frozen')}
                className={`h-10 px-3 rounded-lg text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'frozen'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-sky-800 hover:text-sky-900'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
                <span>محصولات منجمد</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    activeTab === 'frozen' ? 'text-white/85' : 'text-sky-700/80'
                  }`}
                >
                  ({toPersianDigits(frozenItems.length)})
                </span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام محصول یا گروه..."
                aria-label="جستجوی محصول"
                className="w-full h-11 pr-9 pl-8 text-xs sm:text-[13px] bg-slate-50 focus:bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-[#0f5864] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="پاک کردن جستجو"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute left-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Quick Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {INVENTORY_CATEGORY_TABS.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? activeTab === 'frozen'
                        ? 'bg-sky-600 text-white font-bold'
                        : 'bg-[#0f5864] text-white font-bold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 font-semibold'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Product Rows */}
        <div className="flex-1 overflow-y-auto p-4 sm:px-6 space-y-2.5 bg-slate-50/50">
          {filteredItems.length === 0 ? (
            <div className="py-14 px-6 text-center bg-white rounded-xl border border-dashed border-slate-200 space-y-2">
              <p className="text-sm font-bold text-slate-700">
                {activeTab === 'frozen' && frozenItems.length === 0
                  ? 'هنوز هیچ محصول منجمدی ثبت نشده است.'
                  : 'هیچ محصولی مطابق جستجو یا فیلتر انتخاب‌شده یافت نشد.'}
              </p>
              <p className="text-xs text-slate-500">
                {activeTab === 'frozen' && frozenItems.length === 0
                  ? 'برای افزودن محصول منجمد، از صفحه «موجودی اقلام» گزینه منجمد را روی کالای مورد نظر فعال کنید.'
                  : 'فیلتر دسته‌بندی یا عبارت جستجو را تغییر دهید.'}
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const draft = getDraft(item);
              const isZeroStock = item.totalWeight <= 0;
              const existingWeight = existingWeightByProduct.get(
                normalizePersian(item.name)
              );
              const isJustAdded = justAddedId === item.id;
              const rowError = rowErrors[item.id];
              const previewWeight = parseFlexibleNumber(draft.weight);
              const previewPrice = parseFlexibleNumber(draft.price);
              const previewTotal =
                Number.isFinite(previewWeight) &&
                previewWeight > 0 &&
                Number.isFinite(previewPrice) &&
                previewPrice > 0
                  ? previewWeight * previewPrice
                  : 0;

              const handleKeyDownAdd = (
                e: React.KeyboardEvent<HTMLInputElement>
              ) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddItem(item);
                }
              };

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isZeroStock
                      ? 'bg-red-50/35 border-red-200'
                      : existingWeight
                        ? 'bg-emerald-50/30 border-emerald-300/80'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                    {/* Product Info & Live Stock */}
                    <div className="lg:col-span-5 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-600">
                          {item.group}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            isZeroStock ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {isZeroStock
                            ? 'ناموجود (۰ کیلو)'
                            : `موجودی: ${formatKgFa(item.totalWeight)}`}
                        </span>
                        {existingWeight !== undefined && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-[#0f5864] tabular-nums">
                              در سفارش: {formatKgFa(existingWeight)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="font-bold text-sm text-slate-900 leading-snug">
                        {item.name}
                      </div>

                      {(item.salesPriorityLevel || item.emergencySale?.active) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums">
                          {item.salesPriorityLevel && (
                            <span className="font-bold text-amber-700 inline-flex items-center gap-1">
                              <Flag className="w-3 h-3 shrink-0" />
                              اولویت {toPersianDigits(item.salesPriorityLevel)}
                              {item.salesPriority > 0
                                ? ` (${formatKgFa(item.salesPriority)})`
                                : ''}
                            </span>
                          )}
                          {item.emergencySale?.active && (
                            <span className="font-bold text-rose-700 inline-flex items-center gap-1">
                              <Flame className="w-3 h-3 shrink-0" />
                              فروش اورژانسی ({formatKgFa(item.emergencySale.weightKg)})
                            </span>
                          )}
                        </div>
                      )}

                      {isZeroStock && (
                        <div className="text-[11px] font-semibold text-red-600 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>موجودی صفر است (تامین غیرتضمینی)</span>
                        </div>
                      )}
                    </div>

                    {/* Editable Weight Input */}
                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        وزن (کیلو)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        placeholder="مثلاً 10"
                        aria-label={`وزن ${item.name}`}
                        value={draft.weight}
                        onChange={(e) =>
                          setDraftField(item, 'weight', e.target.value)
                        }
                        onKeyDown={handleKeyDownAdd}
                        className="w-full h-10 px-2.5 text-center text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/20"
                      />
                    </div>

                    {/* Editable Sales Price Input */}
                    <div className="lg:col-span-3">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          قیمت فروش (ریال)
                        </label>
                        {item.emergencySale?.active &&
                          item.emergencySale.specialPrice && (
                            <span className="text-[10px] font-bold text-rose-700">
                              قیمت اورژانسی
                            </span>
                          )}
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        aria-label={`قیمت فروش ${item.name}`}
                        value={draft.price}
                        onChange={(e) =>
                          setDraftField(item, 'price', e.target.value)
                        }
                        onKeyDown={handleKeyDownAdd}
                        className="w-full h-10 px-2.5 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/20"
                      />
                    </div>

                    {/* Add to Order Button */}
                    <div className="lg:col-span-2 flex flex-col justify-end lg:pt-5">
                      <button
                        type="button"
                        onClick={() => handleAddItem(item)}
                        className={`w-full h-10 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                          isJustAdded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#0f5864] hover:bg-[#0b434d] text-white'
                        }`}
                      >
                        {isJustAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>اضافه شد</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>افزودن به سفارش</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Live Line Preview or Validation Error */}
                  {(previewTotal > 0 || rowError) && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      {rowError ? (
                        <span className="font-bold text-red-600">{rowError}</span>
                      ) : (
                        <span className="text-slate-500">
                          جمع این ردیف پیش از افزودن:
                        </span>
                      )}
                      {previewTotal > 0 && (
                        <strong className="text-[#0f5864] tabular-nums">
                          {formatRial(previewTotal)}
                        </strong>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="text-xs text-slate-600 tabular-nums">
            اقلام ثبت‌شده در این سفارش:{' '}
            <strong className="text-slate-900">
              {toPersianDigits(addedRowsCount)} قلم
            </strong>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>تایید و بازگشت به فرم سفارش</span>
          </button>
        </div>
      </div>
    </div>
  );
};
