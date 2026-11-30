import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Boxes,
  Check,
  ChevronLeft,
  Clock,
  History,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { INVENTORY_CATEGORY_TABS } from '../../data/initialInventory';
import { InlineInventoryUpdateInput } from '../../hooks/useInventoryStore';
import {
  InventoryAnnouncement,
  InventoryHistoryEntry,
  InventoryItem,
  InventoryRestriction,
} from '../../types/inventory';
import { ToastType } from '../../types/order';
import { toPersianDigits } from '../../utils/jalaliCalendar';

interface InventoryPageProps {
  items: InventoryItem[];
  announcements: InventoryAnnouncement[];
  onUpdateItemInline: (itemId: string, patch: InlineInventoryUpdateInput) => void;
  onChargeStock: (itemId: string, addWeightKg: number, note: string) => void;
  onCalibrateStock: (itemId: string, exactWeightKg: number, note: string) => void;
  onUpdateRestriction: (
    itemId: string,
    restriction: InventoryRestriction | undefined
  ) => void;
  onZeroAllWarehouse: () => void;
  onResetInventoryDemo: () => void;
  onAddAnnouncement: (
    title: string,
    message: string,
    severity: 'info' | 'warning' | 'danger'
  ) => void;
  onDismissAnnouncement: (id: string) => void;
  onNotify: (title: string, message: string, tag: string, type: ToastType) => void;
}

interface RowDraft {
  price: string;
  commission: string;
  totalWeight: string;
  salesPriority: string;
}

type StockStatusFilter = 'all' | 'in_stock' | 'out_of_stock';

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function formatInt(val: number): string {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(
    Math.round(val)
  );
}

function formatKg(val: number): string {
  const formatted = new Intl.NumberFormat('fa-IR', {
    maximumFractionDigits: 2,
  }).format(val);
  return `${formatted} کیلو`;
}

function getHistoryTypeLabel(type: InventoryHistoryEntry['type']): {
  label: string;
  textClass: string;
} {
  switch (type) {
    case 'charge':
      return { label: 'شارژ موجودی', textClass: 'text-emerald-700' };
    case 'calibrate':
      return { label: 'کالیبره وزن', textClass: 'text-sky-700' };
    case 'edit':
      return { label: 'ویرایش ردیف', textClass: 'text-[#0f5864]' };
    case 'restriction':
      return { label: 'محدودیت فروش', textClass: 'text-amber-700' };
    case 'reset':
      return { label: 'ریست انبار', textClass: 'text-red-700' };
  }
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  items,
  announcements,
  onUpdateItemInline,
  onChargeStock,
  onCalibrateStock,
  onUpdateRestriction,
  onZeroAllWarehouse,
  onResetInventoryDemo,
  onAddAnnouncement,
  onDismissAnnouncement,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('همه اقلام');
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>('all');
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  // Action Modals
  const [chargeItemId, setChargeItemId] = useState<string | null>(null);
  const [calibrateItemId, setCalibrateItemId] = useState<string | null>(null);
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [restrictionItemId, setRestrictionItemId] = useState<string | null>(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [resetWarehouseOpen, setResetWarehouseOpen] = useState(false);

  // Modal Form States
  const [chargeAmount, setChargeAmount] = useState('25');
  const [chargeNote, setChargeNote] = useState('');
  const [calibrateWeight, setCalibrateWeight] = useState('0');
  const [calibrateNote, setCalibrateNote] = useState('');
  const [minOrderInput, setMinOrderInput] = useState('');
  const [maxOrderInput, setMaxOrderInput] = useState('');
  const [lowStockInput, setLowStockInput] = useState('');
  const [restrictionNoteInput, setRestrictionNoteInput] = useState('');
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMessage, setAnnounceMessage] = useState('');
  const [announceSeverity, setAnnounceSeverity] = useState<
    'info' | 'warning' | 'danger'
  >('warning');

  const activeChargeItem = useMemo(
    () => items.find((i) => i.id === chargeItemId) ?? null,
    [items, chargeItemId]
  );
  const activeCalibrateItem = useMemo(
    () => items.find((i) => i.id === calibrateItemId) ?? null,
    [items, calibrateItemId]
  );
  const activeHistoryItem = useMemo(
    () => items.find((i) => i.id === historyItemId) ?? null,
    [items, historyItemId]
  );
  const activeRestrictionItem = useMemo(
    () => items.find((i) => i.id === restrictionItemId) ?? null,
    [items, restrictionItemId]
  );

  // Close active sub-modal on Escape
  useEffect(() => {
    const anyOpen =
      chargeItemId !== null ||
      calibrateItemId !== null ||
      historyItemId !== null ||
      restrictionItemId !== null ||
      announceOpen ||
      resetWarehouseOpen;
    if (!anyOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setChargeItemId(null);
        setCalibrateItemId(null);
        setHistoryItemId(null);
        setRestrictionItemId(null);
        setAnnounceOpen(false);
        setResetWarehouseOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    chargeItemId,
    calibrateItemId,
    historyItemId,
    restrictionItemId,
    announceOpen,
    resetWarehouseOpen,
  ]);

  const stats = useMemo(() => {
    let inStockCount = 0;
    let outOfStockCount = 0;
    let totalWarehouseKg = 0;
    for (const item of items) {
      if (item.totalWeight > 0) {
        inStockCount += 1;
        totalWarehouseKg += item.totalWeight;
      } else {
        outOfStockCount += 1;
      }
    }
    return {
      total: items.length,
      inStockCount,
      outOfStockCount,
      totalWarehouseKg: Number(totalWarehouseKg.toFixed(2)),
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = normalizePersian(searchQuery);
    return items.filter((item) => {
      if (selectedCategory !== 'همه اقلام') {
        const matchesCat =
          item.categories.includes(selectedCategory) ||
          normalizePersian(item.group).includes(normalizePersian(selectedCategory)) ||
          normalizePersian(item.name).includes(normalizePersian(selectedCategory));
        if (!matchesCat) return false;
      }

      if (stockFilter === 'in_stock' && item.totalWeight <= 0) return false;
      if (stockFilter === 'out_of_stock' && item.totalWeight > 0) return false;

      if (!q) return true;
      return (
        normalizePersian(item.name).includes(q) ||
        normalizePersian(item.group).includes(q) ||
        item.categories.some((c) => normalizePersian(c).includes(q))
      );
    });
  }, [items, searchQuery, selectedCategory, stockFilter]);

  const getDraft = (item: InventoryItem): RowDraft => {
    return (
      drafts[item.id] ?? {
        price: String(item.price),
        commission: String(item.commission),
        totalWeight: '',
        salesPriority: '',
      }
    );
  };

  const setDraftField = (
    item: InventoryItem,
    field: keyof RowDraft,
    value: string
  ) => {
    setDrafts((prev) => {
      const existing = prev[item.id] ?? {
        price: String(item.price),
        commission: String(item.commission),
        totalWeight: '',
        salesPriority: '',
      };
      return {
        ...prev,
        [item.id]: {
          ...existing,
          [field]: value,
        },
      };
    });
  };

  const handleSaveRow = (item: InventoryItem) => {
    const draft = getDraft(item);
    const patch: InlineInventoryUpdateInput = {};

    if (draft.price.trim() !== '') {
      const parsedPrice = Number(draft.price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        onNotify(
          'قیمت نامعتبر',
          `لطفاً عدد معتبر برای قیمت «${item.name}» وارد کنید.`,
          'موجودی اقلام',
          'warning'
        );
        return;
      }
      patch.price = parsedPrice;
    }

    if (draft.commission.trim() !== '') {
      const parsedCommission = Number(draft.commission);
      if (!Number.isFinite(parsedCommission) || parsedCommission < 0) {
        onNotify(
          'کمیسیون نامعتبر',
          `لطفاً عدد معتبر برای کمیسیون «${item.name}» وارد کنید.`,
          'موجودی اقلام',
          'warning'
        );
        return;
      }
      patch.commission = parsedCommission;
    }

    if (draft.totalWeight.trim() !== '') {
      const parsedWeight = parseFloat(draft.totalWeight);
      if (!Number.isFinite(parsedWeight) || parsedWeight < 0) {
        onNotify(
          'وزن جدید نامعتبر',
          `لطفاً وزن معتبر (صفر یا بزرگ‌تر) برای «${item.name}» وارد کنید.`,
          'موجودی اقلام',
          'warning'
        );
        return;
      }
      patch.totalWeight = parsedWeight;
    }

    if (draft.salesPriority.trim() !== '') {
      const parsedPriority = parseFloat(draft.salesPriority);
      if (!Number.isFinite(parsedPriority) || parsedPriority < 0) {
        onNotify(
          'الویت فروش نامعتبر',
          `لطفاً عدد معتبر برای الویت فروش «${item.name}» وارد کنید.`,
          'موجودی اقلام',
          'warning'
        );
        return;
      }
      patch.salesPriority = parsedPriority;
    }

    const hasChange =
      (patch.price !== undefined && Math.round(patch.price) !== item.price) ||
      (patch.commission !== undefined &&
        Math.round(patch.commission) !== item.commission) ||
      (patch.totalWeight !== undefined &&
        Number(patch.totalWeight.toFixed(2)) !== item.totalWeight) ||
      (patch.salesPriority !== undefined &&
        Number(patch.salesPriority.toFixed(2)) !== item.salesPriority);

    if (!hasChange) {
      onNotify(
        'تغییری ثبت نشد',
        `مقدار جدیدی برای «${item.name}» تغییر داده نشده است.`,
        'موجودی اقلام',
        'info'
      );
      return;
    }

    onUpdateItemInline(item.id, patch);
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setJustSavedId(item.id);
    window.setTimeout(() => {
      setJustSavedId((curr) => (curr === item.id ? null : curr));
    }, 1500);

    const becameZero = patch.totalWeight === 0;
    onNotify(
      becameZero ? 'موجودی کالا صفر شد' : 'اطلاعات کالا ویرایش شد',
      becameZero
        ? `موجودی «${item.name}» روی صفر قرار گرفت. هنگام ثبت سفارش در پنل فروش هشدار عدم موجودی نمایش داده می‌شود.`
        : `تغییرات «${item.name}» با موفقیت در انبار ثبت شد.`,
      'موجودی اقلام',
      becameZero ? 'warning' : 'success'
    );
  };

  const openChargeModal = (item: InventoryItem) => {
    setChargeItemId(item.id);
    setChargeAmount('25');
    setChargeNote('');
  };

  const openCalibrateModal = (item: InventoryItem) => {
    setCalibrateItemId(item.id);
    setCalibrateWeight(String(item.totalWeight));
    setCalibrateNote('');
  };

  const openRestrictionModal = (item: InventoryItem) => {
    setRestrictionItemId(item.id);
    setMinOrderInput(
      item.restriction?.minOrderKg !== undefined
        ? String(item.restriction.minOrderKg)
        : ''
    );
    setMaxOrderInput(
      item.restriction?.maxOrderKg !== undefined
        ? String(item.restriction.maxOrderKg)
        : ''
    );
    setLowStockInput(
      item.restriction?.lowStockThresholdKg !== undefined
        ? String(item.restriction.lowStockThresholdKg)
        : ''
    );
    setRestrictionNoteInput(item.restriction?.note ?? '');
  };

  const openAnnouncementModal = () => {
    const outNames = items
      .filter((i) => i.totalWeight <= 0)
      .slice(0, 4)
      .map((i) => i.name);
    setAnnounceTitle('اطلاعیه وضعیت موجودی انبار');
    setAnnounceMessage(
      outNames.length > 0
        ? `موجودی اقلام ${outNames.join('، ')} در حال حاضر صفر است. لطفاً پیش از تایید نهایی به مشتریان اطلاع‌رسانی شود.`
        : ''
    );
    setAnnounceSeverity(outNames.length > 0 ? 'warning' : 'info');
    setAnnounceOpen(true);
  };

  const handleConfirmCharge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChargeItem) return;
    const qty = parseFloat(chargeAmount);
    if (!Number.isFinite(qty) || qty <= 0) return;
    onChargeStock(activeChargeItem.id, qty, chargeNote);
    onNotify(
      'موجودی شارژ شد',
      `${formatKg(qty)} به موجودی «${activeChargeItem.name}» اضافه شد.`,
      'شارژ انبار',
      'success'
    );
    setChargeItemId(null);
  };

  const handleConfirmCalibrate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCalibrateItem) return;
    const exact = parseFloat(calibrateWeight);
    if (!Number.isFinite(exact) || exact < 0) return;
    onCalibrateStock(activeCalibrateItem.id, exact, calibrateNote);
    onNotify(
      exact === 0 ? 'موجودی کالا صفر شد' : 'وزن کالا کالیبره شد',
      exact === 0
        ? `موجودی «${activeCalibrateItem.name}» به ۰ کیلو کالیبره شد و آلارم پنل فروش فعال است.`
        : `وزن کل «${activeCalibrateItem.name}» روی ${formatKg(exact)} تنظیم شد.`,
      'کالیبره انبار',
      exact === 0 ? 'warning' : 'success'
    );
    setCalibrateItemId(null);
  };

  const handleConfirmRestriction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestrictionItem) return;
    const minVal = minOrderInput.trim() ? parseFloat(minOrderInput) : undefined;
    const maxVal = maxOrderInput.trim() ? parseFloat(maxOrderInput) : undefined;
    const lowVal = lowStockInput.trim() ? parseFloat(lowStockInput) : undefined;

    onUpdateRestriction(activeRestrictionItem.id, {
      minOrderKg:
        minVal !== undefined && Number.isFinite(minVal) && minVal >= 0
          ? minVal
          : undefined,
      maxOrderKg:
        maxVal !== undefined && Number.isFinite(maxVal) && maxVal >= 0
          ? maxVal
          : undefined,
      lowStockThresholdKg:
        lowVal !== undefined && Number.isFinite(lowVal) && lowVal >= 0
          ? lowVal
          : undefined,
      note: restrictionNoteInput.trim() || undefined,
    });
    onNotify(
      'محدودیت فروش ذخیره شد',
      `تنظیمات محدودیت برای «${activeRestrictionItem.name}» به‌روزرسانی شد.`,
      'موجودی اقلام',
      'success'
    );
    setRestrictionItemId(null);
  };

  const handleConfirmAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceTitle.trim() || !announceMessage.trim()) return;
    onAddAnnouncement(announceTitle, announceMessage, announceSeverity);
    onNotify(
      announceTitle.trim(),
      announceMessage.trim(),
      'اعلان انبار',
      announceSeverity
    );
    setAnnounceOpen(false);
  };

  return (
    <div className="flex flex-col gap-3.5 w-full">
      {/* Page Breadcrumb & Summary Header */}
      <header className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-sm sm:text-[13px] text-slate-500">
          <span className="hidden sm:inline">داشبورد مدیریت</span>
          <ChevronLeft className="hidden sm:inline w-4 h-4 text-slate-400" />
          <h1 className="font-bold text-slate-900 text-base sm:text-[15px] inline-flex items-center gap-1.5">
            <Boxes className="w-4 h-4 text-[#0f5864]" />
            موجودی اقلام
          </h1>
        </div>

        {/* Clean Unboxed Metadata Strip (Zero Pills) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
          <span>
            کل اقلام:{' '}
            <strong className="text-slate-900">
              {toPersianDigits(stats.total)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            موجود:{' '}
            <strong className="text-emerald-700">
              {toPersianDigits(stats.inStockCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            ناموجود (صفر):{' '}
            <strong className="text-red-600">
              {toPersianDigits(stats.outOfStockCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            جمع وزن انبار:{' '}
            <strong className="text-[#0f5864]">
              {formatKg(stats.totalWarehouseKg)}
            </strong>
          </span>
        </div>
      </header>

      {/* Active Announcements Banner (if any) */}
      {announcements.length > 0 && (
        <div className="space-y-2">
          {announcements.slice(0, 2).map((ann) => (
            <div
              key={ann.id}
              className={`px-4 py-2.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                ann.severity === 'danger'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : ann.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-sky-50 border-sky-200 text-sky-950'
              }`}
            >
              <div className="flex items-start gap-2 leading-relaxed">
                <Bell className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="ml-1.5">{ann.title}:</strong>
                  <span>{ann.message}</span>
                  <span className="text-[11px] opacity-70 mr-2 tabular-nums">
                    ({ann.createdAt})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismissAnnouncement(ann.id)}
                aria-label="بستن اعلان"
                className="p-1 rounded-lg hover:bg-black/5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Main Inventory Surface (Faithful to Reference Screenshot) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-5 space-y-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {/* Top Search & Action Controls Row (Search right, Create Alert & Reset Warehouse left in RTL) */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="عنوان محصول را وارد کنید"
              aria-label="جستجوی عنوان محصول"
              className="w-full h-11 pr-10 pl-9 text-sm bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 absolute left-2 top-1/2 -translate-y-1/2 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openAnnouncementModal}
              className="flex-1 md:flex-none h-11 px-4 rounded-xl bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span>ایجاد اعلان</span>
            </button>

            <button
              type="button"
              onClick={() => setResetWarehouseOpen(true)}
              className="flex-1 md:flex-none h-11 px-4 rounded-xl bg-red-50/50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-red-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>ریست انبار</span>
            </button>
          </div>
        </div>

        {/* Category Tabs Bar + Stock State Quick Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 flex-1">
            {INVENTORY_CATEGORY_TABS.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#0f5864] text-white font-bold shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/85 font-semibold'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Stock availability segmented filter */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto shrink-0">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'in_stock', label: 'موجود' },
                {
                  id: 'out_of_stock',
                  label: `ناموجود (${toPersianDigits(stats.outOfStockCount)})`,
                },
              ] as Array<{ id: StockStatusFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStockFilter(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  stockFilter === opt.id
                    ? opt.id === 'out_of_stock'
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : opt.id === 'out_of_stock'
                      ? 'text-red-700 hover:text-red-800'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inventory Data Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200/90">
          <table className="w-full min-w-[1160px] border-collapse text-xs">
            <thead>
              <tr className="bg-slate-200/75 text-slate-700 border-b border-slate-200">
                <th className="text-right font-bold px-3.5 py-3.5 whitespace-nowrap">
                  گروه محصول
                </th>
                <th className="text-right font-bold px-3.5 py-3.5 whitespace-nowrap min-w-[210px]">
                  نام محصول
                </th>
                <th className="text-center font-bold px-2.5 py-3.5 whitespace-nowrap">
                  قیمت
                </th>
                <th className="text-center font-bold px-2.5 py-3.5 whitespace-nowrap">
                  کمیسیون
                </th>
                <th className="text-center font-bold px-2.5 py-3.5 whitespace-nowrap">
                  وزن کل
                </th>
                <th className="text-center font-bold px-2.5 py-3.5 whitespace-nowrap">
                  الویت فروش
                </th>
                <th className="text-center font-bold px-2 py-3.5 whitespace-nowrap">
                  قیمت جدید
                </th>
                <th className="text-center font-bold px-2 py-3.5 whitespace-nowrap">
                  کمیسیون
                </th>
                <th className="text-center font-bold px-1.5 py-3.5 whitespace-nowrap">
                  عملیات
                </th>
                <th className="text-center font-bold px-2 py-3.5 whitespace-nowrap">
                  وزن جدید
                </th>
                <th className="text-center font-bold px-2 py-3.5 whitespace-nowrap">
                  الویت فروش
                </th>
                <th className="text-center font-bold px-3 py-3.5 whitespace-nowrap">
                  مدیریت موجودی
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={12}
                    className="px-6 py-12 text-center text-slate-500"
                  >
                    <p className="text-sm font-semibold text-slate-700 mb-2">
                      هیچ کالایی با فیلتر انتخاب‌شده یافت نشد.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('همه اقلام');
                        setStockFilter('all');
                      }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-[#0f5864] bg-[#0f5864]/10 hover:bg-[#0f5864] hover:text-white transition-colors"
                    >
                      نمایش همه اقلام
                    </button>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => {
                  const draft = getDraft(item);
                  const isZeroStock = item.totalWeight <= 0;
                  const isEven = idx % 2 === 1;
                  const isSaved = justSavedId === item.id;
                  const hasRestriction = Boolean(
                    item.restriction &&
                      (item.restriction.minOrderKg !== undefined ||
                        item.restriction.maxOrderKg !== undefined ||
                        item.restriction.note)
                  );

                  const handleKeyDownSave = (
                    e: React.KeyboardEvent<HTMLInputElement>
                  ) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveRow(item);
                    }
                  };

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isEven
                          ? 'bg-slate-100/75 hover:bg-slate-200/50'
                          : 'bg-white hover:bg-slate-50/90'
                      }`}
                    >
                      {/* گروه محصول */}
                      <td className="px-3.5 py-2.5 font-semibold text-slate-700 whitespace-nowrap">
                        {item.group}
                      </td>

                      {/* نام محصول */}
                      <td className="px-3.5 py-2.5">
                        <div className="font-bold text-slate-900 leading-snug">
                          {item.name}
                        </div>
                        {(isZeroStock || hasRestriction) && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px]">
                            {isZeroStock && (
                              <span className="font-bold text-red-600 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                ناموجود (آلارم فروش فعال)
                              </span>
                            )}
                            {hasRestriction && (
                              <span className="font-semibold text-amber-700">
                                {item.restriction?.maxOrderKg !== undefined
                                  ? `سقف سفارش: ${formatKg(item.restriction.maxOrderKg)}`
                                  : item.restriction?.note || 'دارای محدودیت'}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* قیمت */}
                      <td className="px-2.5 py-2.5 text-center tabular-nums font-bold text-slate-800 whitespace-nowrap">
                        {formatInt(item.price)}
                      </td>

                      {/* کمیسیون */}
                      <td className="px-2.5 py-2.5 text-center tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                        {formatInt(item.commission)}
                      </td>

                      {/* وزن کل */}
                      <td className="px-2.5 py-2.5 text-center tabular-nums whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            isZeroStock ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {formatKg(item.totalWeight)}
                        </span>
                      </td>

                      {/* الویت فروش */}
                      <td className="px-2.5 py-2.5 text-center tabular-nums font-semibold text-slate-700 whitespace-nowrap">
                        {formatKg(item.salesPriority)}
                      </td>

                      {/* قیمت جدید */}
                      <td className="px-1.5 py-2">
                        <input
                          type="number"
                          min="0"
                          step="10000"
                          dir="ltr"
                          aria-label={`قیمت جدید ${item.name}`}
                          value={draft.price}
                          onChange={(e) =>
                            setDraftField(item, 'price', e.target.value)
                          }
                          onKeyDown={handleKeyDownSave}
                          className="w-[88px] h-9 px-2 text-center text-xs font-semibold tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/30"
                        />
                      </td>

                      {/* کمیسیون جدید */}
                      <td className="px-1.5 py-2">
                        <input
                          type="number"
                          min="0"
                          step="10000"
                          dir="ltr"
                          aria-label={`کمیسیون جدید ${item.name}`}
                          value={draft.commission}
                          onChange={(e) =>
                            setDraftField(item, 'commission', e.target.value)
                          }
                          onKeyDown={handleKeyDownSave}
                          className="w-[74px] h-9 px-2 text-center text-xs font-semibold tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/30"
                        />
                      </td>

                      {/* دکمه ویرایش */}
                      <td className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleSaveRow(item)}
                          className={`h-9 px-3 rounded-md text-xs font-bold border transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                            isSaved
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600'
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              ثبت شد
                            </>
                          ) : (
                            'ویرایش'
                          )}
                        </button>
                      </td>

                      {/* وزن جدید */}
                      <td className="px-1.5 py-2">
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          dir="ltr"
                          placeholder={String(item.totalWeight)}
                          aria-label={`وزن جدید ${item.name}`}
                          value={draft.totalWeight}
                          onChange={(e) =>
                            setDraftField(item, 'totalWeight', e.target.value)
                          }
                          onKeyDown={handleKeyDownSave}
                          className="w-[68px] h-9 px-2 text-center text-xs font-semibold tabular-nums bg-white border border-slate-200 rounded-md placeholder:text-slate-300 focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/30"
                        />
                      </td>

                      {/* الویت فروش جدید */}
                      <td className="px-1.5 py-2">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          dir="ltr"
                          placeholder={String(item.salesPriority)}
                          aria-label={`الویت فروش جدید ${item.name}`}
                          value={draft.salesPriority}
                          onChange={(e) =>
                            setDraftField(item, 'salesPriority', e.target.value)
                          }
                          onKeyDown={handleKeyDownSave}
                          className="w-[68px] h-9 px-2 text-center text-xs font-semibold tabular-nums bg-white border border-slate-200 rounded-md placeholder:text-slate-300 focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/30"
                        />
                      </td>

                      {/* دکمه‌های کالیبره / شارژ / تاریخچه / محدودیت */}
                      <td className="px-2.5 py-2">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCalibrateModal(item)}
                            className="h-9 px-2.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors whitespace-nowrap"
                          >
                            کالیبره
                          </button>
                          <button
                            type="button"
                            onClick={() => openChargeModal(item)}
                            className="h-9 px-2.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors whitespace-nowrap"
                          >
                            شارژ
                          </button>
                          <button
                            type="button"
                            onClick={() => setHistoryItemId(item.id)}
                            className="h-9 px-2.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors whitespace-nowrap"
                          >
                            تاریخچه
                          </button>
                          <button
                            type="button"
                            onClick={() => openRestrictionModal(item)}
                            className={`h-9 px-2.5 rounded-md text-xs font-bold border transition-colors whitespace-nowrap ${
                              hasRestriction
                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-600 hover:text-white hover:border-amber-600'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600'
                            }`}
                          >
                            محدودیت
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== MODAL: شارژ موجودی ==================== */}
      {activeChargeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`شارژ موجودی ${activeChargeItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setChargeItemId(null);
          }}
        >
          <form
            onSubmit={handleConfirmCharge}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Plus className="w-4 h-4 text-emerald-700 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  شارژ موجودی — {activeChargeItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setChargeItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 tabular-nums">
                <span className="text-slate-600">موجودی فعلی انبار:</span>
                <strong
                  className={
                    activeChargeItem.totalWeight <= 0
                      ? 'text-red-600 text-sm'
                      : 'text-slate-900 text-sm'
                  }
                >
                  {formatKg(activeChargeItem.totalWeight)}
                </strong>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  مقدار افزایش موجودی (کیلوگرم)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  required
                  dir="ltr"
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
                <div className="flex items-center gap-1.5 pt-1">
                  {[10, 25, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setChargeAmount(String(preset))}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors tabular-nums"
                    >
                      +{toPersianDigits(preset)} کیلو
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  توضیحات شارژ (اختیاری)
                </label>
                <input
                  type="text"
                  value={chargeNote}
                  onChange={(e) => setChargeNote(e.target.value)}
                  placeholder="مثلاً: ورود بار جدید کشتارگاه صبح..."
                  className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              {Number.isFinite(parseFloat(chargeAmount)) &&
                parseFloat(chargeAmount) > 0 && (
                  <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between tabular-nums">
                    <span>موجودی نهایی پس از شارژ:</span>
                    <strong className="text-sm">
                      {formatKg(
                        Number(
                          (
                            activeChargeItem.totalWeight +
                            parseFloat(chargeAmount)
                          ).toFixed(2)
                        )
                      )}
                    </strong>
                  </div>
                )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setChargeItemId(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
              >
                ثبت شارژ موجودی
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: کالیبره وزن ==================== */}
      {activeCalibrateItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`کالیبره وزن ${activeCalibrateItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCalibrateItemId(null);
          }}
        >
          <form
            onSubmit={handleConfirmCalibrate}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Scale className="w-4 h-4 text-[#0f5864] shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  کالیبره موجودی — {activeCalibrateItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCalibrateItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 tabular-nums">
                <span className="text-slate-600">موجودی ثبت‌شده فعلی:</span>
                <strong className="text-slate-900 text-sm">
                  {formatKg(activeCalibrateItem.totalWeight)}
                </strong>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">
                    وزن واقعی جدید (کیلوگرم)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCalibrateWeight('0');
                      setCalibrateNote('صفر شدن موجودی پس از انبارگردانی');
                    }}
                    className="text-[11px] font-bold text-red-600 hover:text-red-700 underline underline-offset-2"
                  >
                    صفر کردن موجودی (۰ کیلو)
                  </button>
                </div>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  dir="ltr"
                  value={calibrateWeight}
                  onChange={(e) => setCalibrateWeight(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  علت کالیبره / انبارگردانی
                </label>
                <input
                  type="text"
                  value={calibrateNote}
                  onChange={(e) => setCalibrateNote(e.target.value)}
                  placeholder="مثلاً: افت وزنی سردخانه یا شمارش مجدد باسکول..."
                  className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              {parseFloat(calibrateWeight) === 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    با صفر شدن موجودی، هنگام انتخاب این کالا در پنل کارشناسان فروش، آلارم عدم تضمین تامین نمایش داده خواهد شد.
                  </span>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCalibrateItemId(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors"
              >
                ثبت وزن کالیبره
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: تاریخچه ==================== */}
      {activeHistoryItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تاریخچه موجودی ${activeHistoryItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryItemId(null);
          }}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-4 h-4 text-[#0f5864] shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  تاریخچه تغییرات — {activeHistoryItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-2.5 text-xs">
              {activeHistoryItem.history.length === 0 ? (
                <div className="py-10 text-center text-slate-500">
                  هنوز تغییر ثبت‌شده‌ای در تاریخچه این کالا وجود ندارد.
                </div>
              ) : (
                activeHistoryItem.history.map((entry) => {
                  const badge = getHistoryTypeLabel(entry.type);
                  return (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-bold ${badge.textClass}`}>
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {entry.timestamp}
                        </span>
                      </div>

                      <p className="text-slate-800 leading-relaxed">
                        {entry.note}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums pt-0.5">
                        <span>ثبت‌کننده: {entry.actor}</span>
                        {entry.previousWeight !== undefined &&
                          entry.newWeight !== undefined && (
                            <span>
                              وزن: {formatKg(entry.previousWeight)} ←{' '}
                              <strong className="text-slate-800">
                                {formatKg(entry.newWeight)}
                              </strong>
                            </span>
                          )}
                        {entry.previousPrice !== undefined &&
                          entry.newPrice !== undefined &&
                          entry.previousPrice !== entry.newPrice && (
                            <span>
                              قیمت: {formatInt(entry.previousPrice)} ←{' '}
                              <strong className="text-slate-800">
                                {formatInt(entry.newPrice)}
                              </strong>
                            </span>
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setHistoryItemId(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: محدودیت فروش ==================== */}
      {activeRestrictionItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`محدودیت فروش ${activeRestrictionItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRestrictionItemId(null);
          }}
        >
          <form
            onSubmit={handleConfirmRestriction}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  محدودیت فروش — {activeRestrictionItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRestrictionItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700">
                    حداقل سفارش (کیلو)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    dir="ltr"
                    value={minOrderInput}
                    onChange={(e) => setMinOrderInput(e.target.value)}
                    placeholder="مثلاً 5"
                    className="w-full h-10 px-3 text-xs tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700">
                    حداکثر سفارش (کیلو)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    dir="ltr"
                    value={maxOrderInput}
                    onChange={(e) => setMaxOrderInput(e.target.value)}
                    placeholder="مثلاً 50"
                    className="w-full h-10 px-3 text-xs tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  آستانه هشدار کمبود موجودی (کیلو)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  dir="ltr"
                  value={lowStockInput}
                  onChange={(e) => setLowStockInput(e.target.value)}
                  placeholder="مثلاً 20"
                  className="w-full h-10 px-3 text-xs tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  توضیح محدودیت برای کارشناس فروش
                </label>
                <textarea
                  rows={2}
                  value={restrictionNoteInput}
                  onChange={(e) => setRestrictionNoteInput(e.target.value)}
                  placeholder="مثلاً: فروش فقط با هماهنگی واحد تامین یا صرفاً برای مشتریان VIP..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              {activeRestrictionItem.restriction ? (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateRestriction(activeRestrictionItem.id, undefined);
                    onNotify(
                      'محدودیت حذف شد',
                      `محدودیت فروش «${activeRestrictionItem.name}» برداشته شد.`,
                      'موجودی اقلام',
                      'info'
                    );
                    setRestrictionItemId(null);
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
                >
                  حذف محدودیت
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRestrictionItemId(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors"
                >
                  ذخیره محدودیت
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ایجاد اعلان ==================== */}
      {announceOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ایجاد اعلان انبار"
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAnnounceOpen(false);
          }}
        >
          <form
            onSubmit={handleConfirmAnnouncement}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#0f5864] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 shrink-0" />
                <h2 className="text-sm font-bold">ایجاد اعلان جدید انبار</h2>
              </div>
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  عنوان اعلان
                </label>
                <input
                  type="text"
                  required
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  placeholder="مثلاً: اتمام موجودی برخی اقلام بره"
                  className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  سطح اهمیت اعلان
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'info', label: 'اطلاع‌رسانی' },
                      { id: 'warning', label: 'هشدار موجودی' },
                      { id: 'danger', label: 'فوری / بحرانی' },
                    ] as const
                  ).map((sev) => (
                    <button
                      key={sev.id}
                      type="button"
                      onClick={() => setAnnounceSeverity(sev.id)}
                      className={`h-9 rounded-lg border text-xs font-bold transition-colors ${
                        announceSeverity === sev.id
                          ? sev.id === 'danger'
                            ? 'bg-red-600 text-white border-red-600'
                            : sev.id === 'warning'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-[#0f5864] text-white border-[#0f5864]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {sev.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-700">
                  متن اعلان برای تیم فروش و تولید
                </label>
                <textarea
                  rows={3}
                  required
                  value={announceMessage}
                  onChange={(e) => setAnnounceMessage(e.target.value)}
                  placeholder="توضیحات وضعیت انبار و اقلام ناموجود را وارد کنید..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors"
              >
                انتشار اعلان
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: ریست انبار ==================== */}
      {resetWarehouseOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ریست انبار"
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetWarehouseOpen(false);
          }}
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-red-50 border-b border-red-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-red-800">
                <RotateCcw className="w-4 h-4 shrink-0" />
                <h2 className="text-sm font-bold">ریست موجودی انبار</h2>
              </div>
              <button
                type="button"
                onClick={() => setResetWarehouseOpen(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-red-700 hover:bg-red-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              <p>
                با انتخاب <strong>«صفر کردن کل موجودی»</strong>، وزن کل و الویت فروش تمامی اقلام انبار روی <strong>۰ کیلو</strong> قرار می‌گیرد و هشدار عدم موجودی برای تمامی کالاها در پنل کارشناسان فروش فعال می‌شود.
              </p>
              <p className="text-slate-500">
                همچنین می‌توانید موجودی اولیه نمونه را مجدداً بازیابی کنید.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetInventoryDemo();
                  setDrafts({});
                  onNotify(
                    'موجودی نمونه بازیابی شد',
                    'موجودی اولیه تمامی اقلام انبار بازنشانی شد.',
                    'موجودی اقلام',
                    'info'
                  );
                  setResetWarehouseOpen(false);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold text-[#0f5864] bg-white border border-[#0f5864]/40 hover:bg-[#0f5864] hover:text-white transition-colors"
              >
                بازیابی موجودی نمونه
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResetWarehouseOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onZeroAllWarehouse();
                    setDrafts({});
                    onNotify(
                      'انبار ریست شد',
                      'موجودی تمامی اقلام انبار روی ۰ کیلو قرار گرفت.',
                      'ریست انبار',
                      'warning'
                    );
                    setResetWarehouseOpen(false);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
                >
                  صفر کردن کل موجودی
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
