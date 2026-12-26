import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Edit3,
  FileCheck2,
  Flag,
  Flame,
  MessageSquareText,
  Plus,
  Search,
  ShoppingCart,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { INVENTORY_CATEGORY_TABS } from '../../data/initialInventory';
import { InventoryItem } from '../../types/inventory';
import { formatRial } from '../../utils/formatters';
import { formatJalaliSlash, toPersianDigits } from '../../utils/jalaliCalendar';
import { CustomerOrderDraftDetails } from './CustomerOrderDetailsModal';

export interface CatalogPickerAddPayload {
  productName: string;
  requestedWeight: number;
  unitPrice: number;
  notes?: string;
  inventoryItem?: InventoryItem;
}

interface ExistingOrderRowSummary {
  rowId?: string;
  productName: string;
  requestedWeight: string;
  unitPrice: string;
  notes?: string;
}

interface ProductCatalogPickerModalProps {
  open: boolean;
  inventoryItems: InventoryItem[];
  existingRows: ExistingOrderRowSummary[];
  onAddProduct: (payload: CatalogPickerAddPayload) => void;
  onRemoveRow?: (rowId: string) => void;
  onUpdateRowNote?: (rowId: string, notes: string) => void;
  proformaOrderContext?: CustomerOrderDraftDetails | null;
  orderNotes?: string;
  onOrderNotesChange?: (notes: string) => void;
  onBackToDetails?: () => void;
  onSubmitProforma?: () => void;
  proformaError?: string;
  zeroStockAcknowledged?: boolean;
  onZeroStockAcknowledgeChange?: (checked: boolean) => void;
  onClose: () => void;
}

interface ProductRowDraft {
  weight: string;
  price: string;
  notes: string;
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

const COLUMN_GRID_CLASS =
  'sm:grid sm:grid-cols-[minmax(0,1fr)_4.75rem_6rem_4.5rem_4.5rem] sm:items-center sm:gap-2';

const ColumnHeaderRow: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    className={`hidden sm:grid sm:grid-cols-[minmax(0,1fr)_4.75rem_6rem_4.5rem_4.5rem] items-center gap-2 px-2.5 py-2 text-[11px] font-bold text-slate-600 select-none ${className}`}
  >
    <div className="text-right">عنوان محصول</div>
    <div className="text-center leading-tight">وزن قابل سفارش</div>
    <div className="text-center">قیمت</div>
    <div className="text-center leading-tight">وزن سفارش</div>
    <div aria-hidden="true" />
  </div>
);

export const ProductCatalogPickerModal: React.FC<ProductCatalogPickerModalProps> = ({
  open,
  inventoryItems,
  existingRows,
  onAddProduct,
  onRemoveRow,
  onUpdateRowNote,
  proformaOrderContext = null,
  orderNotes = '',
  onOrderNotesChange,
  onBackToDetails,
  onSubmitProforma,
  proformaError = '',
  zeroStockAcknowledged = false,
  onZeroStockAcknowledgeChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogTempTab>('fresh');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('همه اقلام');
  const [drafts, setDrafts] = useState<Record<string, ProductRowDraft>>({});
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});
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
          normalizePersian(item.group).includes(
            normalizePersian(selectedCategory)
          ) ||
          normalizePersian(item.name).includes(
            normalizePersian(selectedCategory)
          );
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

  const cartItems = useMemo(
    () =>
      existingRows
        .map((r, index) => {
          const weight = parseFlexibleNumber(r.requestedWeight);
          const price = parseFlexibleNumber(r.unitPrice);
          const safeWeight = Number.isFinite(weight) && weight > 0 ? weight : 0;
          const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
          return {
            key: r.rowId ?? `${r.productName}-${index}`,
            rowId: r.rowId,
            productName: r.productName.trim(),
            weight: safeWeight,
            price: safePrice,
            notes: r.notes ?? '',
            lineTotal: safeWeight * safePrice,
          };
        })
        .filter((r) => r.productName !== ''),
    [existingRows]
  );

  const inventoryByName = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const inv of inventoryItems) {
      map.set(normalizePersian(inv.name), inv);
    }
    return map;
  }, [inventoryItems]);

  const cartSummary = useMemo(() => {
    let totalWeight = 0;
    let totalAmount = 0;
    for (const item of cartItems) {
      totalWeight += item.weight;
      totalAmount += item.lineTotal;
    }
    return {
      count: cartItems.length,
      totalWeight: Number(totalWeight.toFixed(2)),
      totalAmount,
    };
  }, [cartItems]);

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
        notes: '',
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
        notes: '',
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
        [item.id]: 'وزن معتبر وارد کنید',
      }));
      return;
    }

    if (!draft.price.trim() || !Number.isFinite(price) || price <= 0) {
      setRowErrors((prev) => ({
        ...prev,
        [item.id]: 'قیمت معتبر وارد کنید',
      }));
      return;
    }

    onAddProduct({
      productName: item.name,
      requestedWeight: Number(weight.toFixed(2)),
      unitPrice: Math.round(price),
      notes: draft.notes.trim() || undefined,
      inventoryItem: item,
    });

    // Clear entered weight & note while keeping user's edited price for fast repeat adds
    setDrafts((prev) => ({
      ...prev,
      [item.id]: {
        weight: '',
        price: String(Math.round(price)),
        notes: '',
      },
    }));
    setExpandedNoteIds((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="لیست کامل محصولات برای افزودن به سفارش"
      className="no-print fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[1420px] rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col lg:flex-row h-[94dvh] sm:h-[90vh]">
        {/* RIGHT PANE (RTL first): Search, Category & Fresh/Frozen Filter Bar, Two-Column Tabular Product List */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white">
          {/* Top Search & Filter Bar */}
          <div className="px-3.5 sm:px-5 pt-3.5 pb-2.5 border-b border-slate-200 bg-white space-y-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="عنوان محصول را وارد کنید..."
                  aria-label="جستجوی محصول"
                  className="w-full h-10 pr-9 pl-8 text-xs sm:text-[13px] bg-slate-50 focus:bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="پاک کردن جستجو"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute left-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="بستن لیست محصولات"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 lg:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Filters + Fresh / Frozen Separate Tabs on the same compact row */}
            <div className="flex flex-wrap items-center gap-1.5">
              {INVENTORY_CATEGORY_TABS.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`h-8 px-3 rounded-lg text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0f5864] text-white font-bold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 font-semibold'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}

              <span
                aria-hidden="true"
                className="h-5 w-px bg-slate-200 mx-1 hidden sm:inline-block"
              />

              {/* Fresh vs Frozen Separate Tabs */}
              <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('fresh')}
                  className={`h-7 px-3 rounded-md text-[11px] font-bold transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                    activeTab === 'fresh'
                      ? 'bg-[#0f5864] text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span>تازه</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      activeTab === 'fresh' ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    ({toPersianDigits(freshItems.length)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('frozen')}
                  className={`h-7 px-3 rounded-md text-[11px] font-bold transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                    activeTab === 'frozen'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-sky-800 hover:text-sky-900'
                  }`}
                >
                  <Snowflake className="w-3 h-3 shrink-0" />
                  <span>منجمد</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      activeTab === 'frozen'
                        ? 'text-white/85'
                        : 'text-sky-700/80'
                    }`}
                  >
                    ({toPersianDigits(frozenItems.length)})
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Sticky Column Headers matching the two-column strip grid */}
          {filteredItems.length > 0 && (
            <div className="px-3.5 sm:px-5 bg-slate-50 border-b border-slate-200 shrink-0">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-3">
                <ColumnHeaderRow />
                {filteredItems.length > 1 && (
                  <ColumnHeaderRow className="hidden xl:grid" />
                )}
              </div>
            </div>
          )}

          {/* Scrollable Two-Column Product Strips */}
          <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-2.5 bg-slate-50/40">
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
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-3 gap-y-1.5 content-start">
                {filteredItems.map((item) => {
                  const draft = getDraft(item);
                  const isZeroStock = item.totalWeight <= 0;
                  const hasEmergency = Boolean(item.emergencySale?.active);
                  const hasPriority = Boolean(item.salesPriorityLevel);
                  const existingWeight = existingWeightByProduct.get(
                    normalizePersian(item.name)
                  );
                  const isJustAdded = justAddedId === item.id;
                  const rowError = rowErrors[item.id];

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
                      className={`rounded-lg border px-2.5 py-1.5 transition-colors ${
                        hasEmergency
                          ? 'bg-rose-50/75 border-rose-300 border-r-4 border-r-rose-500 hover:border-rose-400'
                          : hasPriority
                            ? 'bg-amber-50/75 border-amber-300 border-r-4 border-r-amber-500 hover:border-amber-400'
                            : existingWeight !== undefined
                              ? 'bg-emerald-50/35 border-emerald-300/80'
                              : isZeroStock
                                ? 'bg-red-50/35 border-red-200/90'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className={`flex flex-col gap-2 ${COLUMN_GRID_CLASS}`}>
                        {/* 1. عنوان محصول */}
                        <div className="min-w-0 flex items-start justify-between gap-2 sm:block">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 leading-snug inline-flex items-start gap-1">
                              {hasEmergency && (
                                <Flame className="w-3.5 h-3.5 text-rose-600 fill-rose-500/20 shrink-0 mt-0.5" />
                              )}
                              {hasPriority && (
                                <Flag className="w-3.5 h-3.5 text-amber-600 fill-amber-500/20 shrink-0 mt-0.5" />
                              )}
                              <span>{item.name}</span>
                            </div>
                            {(existingWeight !== undefined ||
                              item.salesPriorityLevel ||
                              item.emergencySale?.active) && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tabular-nums mt-0.5">
                                {existingWeight !== undefined && (
                                  <span className="font-bold text-[#0f5864]">
                                    در سبد: {formatKgFa(existingWeight)}
                                  </span>
                                )}
                                {item.salesPriorityLevel && (
                                  <span className="font-bold text-amber-700 inline-flex items-center gap-0.5">
                                    <Flag className="w-2.5 h-2.5 shrink-0 fill-amber-500/25" />
                                    اولویت {toPersianDigits(item.salesPriorityLevel)}
                                    {item.salesPriority > 0
                                      ? ` (${formatKgFa(item.salesPriority)})`
                                      : ''}
                                  </span>
                                )}
                                {item.emergencySale?.active && (
                                  <span className="font-bold text-rose-700 inline-flex items-center gap-0.5">
                                    <Flame className="w-2.5 h-2.5 shrink-0 fill-rose-500/25" />
                                    فروش اورژانسی ({formatKgFa(item.emergencySale.weightKg)})
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Mobile-only stock display next to title */}
                          <span
                            className={`sm:hidden text-[11px] font-bold tabular-nums shrink-0 ${
                              isZeroStock ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            {formatKgFa(item.totalWeight)}
                          </span>
                        </div>

                        {/* 2. وزن قابل سفارش (Desktop column) */}
                        <div
                          className={`hidden sm:block text-center text-[11px] font-bold tabular-nums whitespace-nowrap ${
                            isZeroStock ? 'text-red-600' : 'text-emerald-700'
                          }`}
                          title={
                            isZeroStock
                              ? 'موجودی صفر است (تامین غیرتضمینی)'
                              : `وزن قابل سفارش: ${formatKgFa(item.totalWeight)}`
                          }
                        >
                          {formatKgFa(item.totalWeight)}
                        </div>

                        {/* 3, 4, 5: قیمت + وزن سفارش + دکمه توضیحات و + */}
                        <div className="grid grid-cols-[1fr_5rem_4.5rem] gap-1.5 items-center sm:contents">
                          {/* 3. قیمت */}
                          <div>
                            <label className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-0.5">
                              قیمت (ریال)
                            </label>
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
                              className="w-full h-8 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/20"
                            />
                          </div>

                          {/* 4. وزن سفارش */}
                          <div>
                            <label className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-0.5">
                              وزن سفارش
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              placeholder="0"
                              aria-label={`وزن سفارش ${item.name}`}
                              value={draft.weight}
                              onChange={(e) =>
                                setDraftField(item, 'weight', e.target.value)
                              }
                              onKeyDown={handleKeyDownAdd}
                              className="w-full h-8 px-1.5 text-center text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/20"
                            />
                          </div>

                          {/* 5. دکمه توضیحات + دکمه + */}
                          <div className="self-end sm:self-center flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedNoteIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              aria-label={`توضیحات ${item.name}`}
                              title="نوشتن توضیحات برای این محصول"
                              className={`w-8 h-8 rounded-md inline-flex items-center justify-center border transition-colors shrink-0 ${
                                draft.notes.trim() || expandedNoteIds[item.id]
                                  ? 'bg-amber-50 border-amber-400 text-amber-700'
                                  : 'bg-white border-slate-200 text-slate-500 hover:text-[#0f5864] hover:border-slate-300'
                              }`}
                            >
                              <MessageSquareText className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleAddItem(item)}
                              aria-label={`افزودن ${item.name} به سبد سفارش`}
                              title="افزودن به سبد سفارش"
                              className={`w-9 h-8 rounded-md inline-flex items-center justify-center transition-colors shrink-0 ${
                                isJustAdded
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#0f5864] hover:bg-[#0b434d] text-white'
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Plus className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {(expandedNoteIds[item.id] || draft.notes.trim() !== '') && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-100">
                          <input
                            type="text"
                            value={draft.notes}
                            onChange={(e) =>
                              setDraftField(item, 'notes', e.target.value)
                            }
                            onKeyDown={handleKeyDownAdd}
                            placeholder={`توضیحات برای ${item.name} (مثلاً: خردشده، بدون چربی، بسته‌بندی وکیوم...)`}
                            className="w-full h-7 px-2.5 text-[11px] bg-amber-50/40 border border-amber-200 rounded-md focus:outline-none focus:border-[#0f5864] focus:bg-white placeholder:text-slate-400"
                          />
                        </div>
                      )}

                      {rowError && (
                        <div className="mt-1 text-[10px] font-bold text-red-600">
                          {rowError}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* LEFT PANE (RTL second): سبد سفارش (Live Order Basket) */}
        <aside className="lg:w-[340px] xl:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-r border-slate-200 bg-slate-50 flex flex-col max-h-[42vh] lg:max-h-none">
          {/* Basket Header */}
          <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#0f5864]/10 text-[#0f5864] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-[13px] font-bold text-slate-900">
                  سبد سفارش
                </h2>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {toPersianDigits(cartSummary.count)} قلم ·{' '}
                  {formatKgFa(cartSummary.totalWeight)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="بستن پنجره انتخاب کالا"
              className="hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Customer Order Context Summary (in Direct Proforma Mode) */}
          {proformaOrderContext && (
            <div className="px-3.5 py-2.5 bg-[#0f5864]/5 border-b border-slate-200 space-y-1 text-[11px] shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 truncate">
                  خریدار: {proformaOrderContext.customerName}
                </span>
                {onBackToDetails && (
                  <button
                    type="button"
                    onClick={onBackToDetails}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0f5864] hover:underline shrink-0"
                  >
                    <Edit3 className="w-3 h-3" />
                    ویرایش جزئیات
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600 tabular-nums">
                <span>
                  تاریخ: <strong dir="ltr">{formatJalaliSlash(proformaOrderContext.deliveryDate)}</strong>
                </span>
                <span>
                  ساعت: <strong>{proformaOrderContext.deliverySlot}</strong>
                </span>
              </div>
              <div className="text-slate-500 truncate">
                آدرس: {proformaOrderContext.address}
              </div>
            </div>
          )}

          {/* Basket Items List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {cartItems.length === 0 ? (
              <div className="h-full min-h-[90px] flex flex-col items-center justify-center text-center px-3 py-6 text-slate-400">
                <p className="text-xs font-semibold text-slate-500">
                  سبد سفارش خالی است
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  وزن سفارش را کنار محصول وارد کرده و روی + بزنید
                </p>
              </div>
            ) : (
              cartItems.map((row) => {
                const matched = inventoryByName.get(normalizePersian(row.productName));
                const rowEmergency = Boolean(matched?.emergencySale?.active);
                const rowPriority = matched?.salesPriorityLevel ?? null;
                return (
                  <div
                    key={row.key}
                    className={`rounded-lg border px-2.5 py-2 space-y-1.5 ${
                      rowEmergency
                        ? 'bg-rose-50/70 border-rose-300 border-r-4 border-r-rose-500'
                        : rowPriority
                          ? 'bg-amber-50/70 border-amber-300 border-r-4 border-r-amber-500'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 leading-snug flex items-center gap-1 truncate">
                          {rowEmergency && (
                            <Flame className="w-3 h-3 text-rose-600 shrink-0" />
                          )}
                          {rowPriority && (
                            <Flag className="w-3 h-3 text-amber-600 shrink-0" />
                          )}
                          <span className="truncate">{row.productName}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 tabular-nums flex flex-wrap items-center gap-x-1.5">
                          <span className="font-bold text-[#0f5864]">
                            {formatKgFa(row.weight)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ×
                          </span>
                          <span>{formatRial(row.price)}</span>
                        </div>
                        {row.lineTotal > 0 && (
                          <div className="text-[11px] font-bold text-slate-800 tabular-nums">
                            {formatRial(row.lineTotal)}
                          </div>
                        )}
                      </div>

                      {onRemoveRow && row.rowId && (
                        <button
                          type="button"
                          onClick={() => onRemoveRow(row.rowId!)}
                          aria-label={`حذف ${row.productName} از سبد`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Per-Product Note Input directly in Basket */}
                    {onUpdateRowNote && row.rowId && (
                      <div>
                        <input
                          type="text"
                          value={row.notes}
                          onChange={(e) => onUpdateRowNote(row.rowId!, e.target.value)}
                          placeholder="توضیحات این محصول (اختیاری)..."
                          className="w-full h-7 px-2 text-[11px] bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#0f5864] focus:bg-white placeholder:text-slate-400"
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Basket Summary, Order Notes & Actions */}
          <div className="p-3 border-t border-slate-200 bg-white space-y-2.5 shrink-0">
            {onOrderNotesChange && (
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  توضیحات سفارش
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => onOrderNotesChange(e.target.value)}
                  placeholder="توضیحات کلی سفارش برای واحد تولید و ارسال..."
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864] focus:bg-white resize-none"
                />
              </div>
            )}

            {/* Zero-Stock Confirmation in Direct Proforma Mode */}
            {proformaOrderContext &&
              cartItems.some((c) => {
                const inv = inventoryByName.get(normalizePersian(c.productName));
                return Boolean(inv && inv.totalWeight <= 0);
              }) && (
                <label className="flex items-start gap-2 p-2 rounded-lg bg-red-50 border border-red-200 text-[10px] text-red-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={zeroStockAcknowledged}
                    onChange={(e) =>
                      onZeroStockAcknowledgeChange?.(e.target.checked)
                    }
                    className="mt-0.5 w-3.5 h-3.5 accent-red-600 shrink-0"
                  />
                  <span className="leading-relaxed font-semibold">
                    کالای ناموجود در سبد هست؛ به مشتری اعلام شد که تامین آن تضمینی
                    نیست.
                  </span>
                </label>
              )}

            {proformaError && (
              <div className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{proformaError}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-500 font-semibold">جمع کل سبد:</span>
              <strong className="text-[#0f5864] text-sm">
                {formatRial(cartSummary.totalAmount)}
              </strong>
            </div>

            {proformaOrderContext && onSubmitProforma ? (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  onClick={onSubmitProforma}
                  className="h-9 px-3 rounded-lg bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <span>ثبت پیش‌فاکتور</span>
                </button>

                <button
                  type="button"
                  onClick={onBackToDetails ?? onClose}
                  className="h-9 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  {onBackToDetails ? 'بازگشت' : 'بستن'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3 rounded-lg bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>تایید و بازگشت به سفارش</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  بستن
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
