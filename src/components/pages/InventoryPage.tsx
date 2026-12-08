import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  Flag,
  Flame,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { INVENTORY_CATEGORY_TABS } from '../../data/initialInventory';
import {
  EmergencySaleInput,
  InlineInventoryUpdateInput,
} from '../../hooks/useInventoryStore';
import {
  InventoryAnnouncement,
  InventoryHistoryEntry,
  InventoryItem,
  InventoryProductType,
  SalesPriorityLevel,
  WeightAllocationSource,
} from '../../types/inventory';
import { ToastType } from '../../types/order';
import { toPersianDigits } from '../../utils/jalaliCalendar';

interface InventoryPageProps {
  items: InventoryItem[];
  announcements: InventoryAnnouncement[];
  onUpdateItemInline: (itemId: string, patch: InlineInventoryUpdateInput) => void;
  onChargeStock: (itemId: string, addWeightKg: number, note: string) => void;
  onCalibrateStock: (itemId: string, exactWeightKg: number, note: string) => void;
  onToggleFrozen: (itemId: string, hasFrozen: boolean) => void;
  onConvertToFrozen: (
    sourceItemId: string,
    transferWeightKg: number,
    note?: string
  ) => void;
  onUpdateSalesPriority: (
    itemId: string,
    level: SalesPriorityLevel | null,
    weightKg: number,
    note?: string,
    weightSource?: WeightAllocationSource
  ) => void;
  onUpdateEmergencySale: (itemId: string, input: EmergencySaleInput | null) => void;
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

type InventoryTempTab = 'fresh' | 'frozen';

type StockStatusFilter =
  | 'all'
  | 'in_stock'
  | 'out_of_stock'
  | 'priority'
  | 'emergency';

function normalizePersian(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function isFrozenProduct(item: InventoryItem): boolean {
  return (
    Boolean(item.isFrozenVariant) ||
    normalizePersian(item.group).includes('منجمد') ||
    normalizePersian(item.name).includes('منجمد')
  );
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

function getPriorityStyle(level: SalesPriorityLevel): {
  label: string;
  shortLabel: string;
  desc: string;
  textClass: string;
  activeBtnClass: string;
} {
  switch (level) {
    case 1:
      return {
        label: 'اولویت ۱',
        shortLabel: 'اولویت ۱',
        desc: 'بالاترین اولویت فروش',
        textClass: 'text-red-700',
        activeBtnClass: 'bg-red-600 text-white border-red-600',
      };
    case 2:
      return {
        label: 'اولویت ۲',
        shortLabel: 'اولویت ۲',
        desc: 'اولویت فروش متوسط',
        textClass: 'text-amber-700',
        activeBtnClass: 'bg-amber-600 text-white border-amber-600',
      };
    case 3:
      return {
        label: 'اولویت ۳',
        shortLabel: 'اولویت ۳',
        desc: 'اولویت فروش عادی',
        textClass: 'text-[#0f5864]',
        activeBtnClass: 'bg-[#0f5864] text-white border-[#0f5864]',
      };
  }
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
    case 'priority':
      return { label: 'اولویت فروش', textClass: 'text-amber-700' };
    case 'emergency_sale':
      return { label: 'فروش اورژانسی', textClass: 'text-rose-700' };
    case 'freeze_transfer':
      return { label: 'تبدیل به منجمد', textClass: 'text-sky-700' };
    case 'edit':
      return { label: 'ویرایش کالا', textClass: 'text-[#0f5864]' };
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
  onToggleFrozen,
  onConvertToFrozen,
  onUpdateSalesPriority,
  onUpdateEmergencySale,
  onZeroAllWarehouse,
  onResetInventoryDemo,
  onAddAnnouncement,
  onDismissAnnouncement,
  onNotify,
}) => {
  const [activeTempTab, setActiveTempTab] = useState<InventoryTempTab>('fresh');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('همه اقلام');
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>('all');

  // Expanded Product Card + Inline Price Editing
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [cardPriceDrafts, setCardPriceDrafts] = useState<Record<string, string>>({});
  const [cardPriceErrors, setCardPriceErrors] = useState<Record<string, string>>({});
  const [cardPriceSavedId, setCardPriceSavedId] = useState<string | null>(null);

  // Action Modals
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [priorityItemId, setPriorityItemId] = useState<string | null>(null);
  const [emergencyItemId, setEmergencyItemId] = useState<string | null>(null);
  const [freezeTransferSourceId, setFreezeTransferSourceId] = useState<string | null>(
    null
  );
  const [chargeItemId, setChargeItemId] = useState<string | null>(null);
  const [calibrateItemId, setCalibrateItemId] = useState<string | null>(null);
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [resetWarehouseOpen, setResetWarehouseOpen] = useState(false);

  // Edit Product Modal Form State
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editOverheadPercent, setEditOverheadPercent] = useState('70');
  const [editCommission, setEditCommission] = useState('0');
  const [editDeductionDayLimit, setEditDeductionDayLimit] = useState('2');
  const [editChargeDayLimit, setEditChargeDayLimit] = useState('0');
  const [editDescription, setEditDescription] = useState('');
  const [editProductType, setEditProductType] =
    useState<InventoryProductType>('normal');
  const [editIsVisible, setEditIsVisible] = useState(true);
  const [editVisibleForSellers, setEditVisibleForSellers] = useState(true);
  const [editVisibleForProduction, setEditVisibleForProduction] = useState(true);
  const [editHasFrozen, setEditHasFrozen] = useState(false);
  const [editDisplayOrder, setEditDisplayOrder] = useState('0');
  const [editError, setEditError] = useState('');

  // Sales Priority Modal Form State
  const [priorityLevel, setPriorityLevel] = useState<SalesPriorityLevel>(1);
  const [priorityWeight, setPriorityWeight] = useState('');
  const [priorityWeightSource, setPriorityWeightSource] =
    useState<WeightAllocationSource>('separate');
  const [priorityNote, setPriorityNote] = useState('');
  const [priorityError, setPriorityError] = useState('');

  // Emergency Sale Modal Form State
  const [emergencyWeight, setEmergencyWeight] = useState('');
  const [emergencyWeightSource, setEmergencyWeightSource] =
    useState<WeightAllocationSource>('separate');
  const [emergencySpecialPrice, setEmergencySpecialPrice] = useState('');
  const [emergencyNote, setEmergencyNote] = useState('');
  const [emergencyError, setEmergencyError] = useState('');

  // Convert-to-Frozen Modal Form State
  const [freezeTransferWeight, setFreezeTransferWeight] = useState('');
  const [freezeTransferNote, setFreezeTransferNote] = useState('');
  const [freezeTransferError, setFreezeTransferError] = useState('');

  // Charge / Calibrate / Announcement Modal Form States
  const [chargeAmount, setChargeAmount] = useState('25');
  const [chargeNote, setChargeNote] = useState('');
  const [chargeError, setChargeError] = useState('');
  const [calibrateWeight, setCalibrateWeight] = useState('0');
  const [calibrateNote, setCalibrateNote] = useState('');
  const [calibrateError, setCalibrateError] = useState('');
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMessage, setAnnounceMessage] = useState('');
  const [announceSeverity, setAnnounceSeverity] = useState<
    'info' | 'warning' | 'danger'
  >('warning');

  const activeEditItem = useMemo(
    () => items.find((i) => i.id === editItemId) ?? null,
    [items, editItemId]
  );
  const activePriorityItem = useMemo(
    () => items.find((i) => i.id === priorityItemId) ?? null,
    [items, priorityItemId]
  );
  const activeEmergencyItem = useMemo(
    () => items.find((i) => i.id === emergencyItemId) ?? null,
    [items, emergencyItemId]
  );
  const activeFreezeSourceItem = useMemo(
    () => items.find((i) => i.id === freezeTransferSourceId) ?? null,
    [items, freezeTransferSourceId]
  );
  const activeFreezeTargetItem = useMemo(
    () =>
      activeFreezeSourceItem
        ? items.find(
            (i) =>
              i.parentItemId === activeFreezeSourceItem.id ||
              i.id === `${activeFreezeSourceItem.id}-frozen`
          ) ?? null
        : null,
    [items, activeFreezeSourceItem]
  );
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

  // Close active sub-modal on Escape
  useEffect(() => {
    const anyOpen =
      editItemId !== null ||
      priorityItemId !== null ||
      emergencyItemId !== null ||
      freezeTransferSourceId !== null ||
      chargeItemId !== null ||
      calibrateItemId !== null ||
      historyItemId !== null ||
      announceOpen ||
      resetWarehouseOpen;
    if (!anyOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditItemId(null);
        setPriorityItemId(null);
        setEmergencyItemId(null);
        setFreezeTransferSourceId(null);
        setChargeItemId(null);
        setCalibrateItemId(null);
        setHistoryItemId(null);
        setAnnounceOpen(false);
        setResetWarehouseOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    editItemId,
    priorityItemId,
    emergencyItemId,
    freezeTransferSourceId,
    chargeItemId,
    calibrateItemId,
    historyItemId,
    announceOpen,
    resetWarehouseOpen,
  ]);

  const { freshItems, frozenItems } = useMemo(() => {
    const fresh: InventoryItem[] = [];
    const frozen: InventoryItem[] = [];
    for (const item of items) {
      if (isFrozenProduct(item)) {
        frozen.push(item);
      } else {
        fresh.push(item);
      }
    }
    return { freshItems: fresh, frozenItems: frozen };
  }, [items]);

  const tabItems = activeTempTab === 'fresh' ? freshItems : frozenItems;

  const stats = useMemo(() => {
    let inStockCount = 0;
    let outOfStockCount = 0;
    let priorityCount = 0;
    let emergencyCount = 0;
    let totalWarehouseKg = 0;
    for (const item of items) {
      if (item.salesPriorityLevel) priorityCount += 1;
      if (item.emergencySale?.active) emergencyCount += 1;
      if (item.totalWeight > 0) {
        inStockCount += 1;
        totalWarehouseKg += item.totalWeight;
      } else {
        outOfStockCount += 1;
      }
    }
    return {
      total: items.length,
      freshCount: freshItems.length,
      frozenCount: frozenItems.length,
      inStockCount,
      outOfStockCount,
      priorityCount,
      emergencyCount,
      totalWarehouseKg: Number(totalWarehouseKg.toFixed(2)),
    };
  }, [items, freshItems.length, frozenItems.length]);

  const tabStats = useMemo(() => {
    let outOfStockCount = 0;
    let priorityCount = 0;
    let emergencyCount = 0;
    for (const item of tabItems) {
      if (item.totalWeight <= 0) outOfStockCount += 1;
      if (item.salesPriorityLevel) priorityCount += 1;
      if (item.emergencySale?.active) emergencyCount += 1;
    }
    return { outOfStockCount, priorityCount, emergencyCount };
  }, [tabItems]);

  const filteredItems = useMemo(() => {
    const q = normalizePersian(searchQuery);
    const list = tabItems.filter((item) => {
      if (selectedCategory !== 'همه اقلام') {
        const matchesCat =
          item.categories.includes(selectedCategory) ||
          normalizePersian(item.group).includes(normalizePersian(selectedCategory)) ||
          normalizePersian(item.name).includes(normalizePersian(selectedCategory));
        if (!matchesCat) return false;
      }

      if (stockFilter === 'in_stock' && item.totalWeight <= 0) return false;
      if (stockFilter === 'out_of_stock' && item.totalWeight > 0) return false;
      if (stockFilter === 'priority' && !item.salesPriorityLevel) return false;
      if (stockFilter === 'emergency' && !item.emergencySale?.active) return false;

      if (!q) return true;
      return (
        normalizePersian(item.name).includes(q) ||
        normalizePersian(item.group).includes(q) ||
        item.categories.some((c) => normalizePersian(c).includes(q))
      );
    });

    if (stockFilter === 'priority') {
      return [...list].sort(
        (a, b) => (a.salesPriorityLevel ?? 99) - (b.salesPriorityLevel ?? 99)
      );
    }

    return list;
  }, [tabItems, searchQuery, selectedCategory, stockFilter]);

  const handleToggleCard = (itemId: string) => {
    setExpandedItemId((prev) => (prev === itemId ? null : itemId));
  };

  const handleSaveCardBoxPrice = (e: React.FormEvent, item: InventoryItem) => {
    e.preventDefault();
    e.stopPropagation();
    const rawValue = cardPriceDrafts[item.id] ?? String(item.price);
    const parsedPrice = parseFlexibleNumber(rawValue);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setCardPriceErrors((prev) => ({
        ...prev,
        [item.id]: 'عدد معتبر وارد کنید.',
      }));
      return;
    }

    const rounded = Math.round(parsedPrice);
    if (rounded === item.price) {
      setCardPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setCardPriceErrors((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setCardPriceSavedId(item.id);
      window.setTimeout(() => {
        setCardPriceSavedId((curr) => (curr === item.id ? null : curr));
      }, 1200);
      return;
    }

    onUpdateItemInline(item.id, { price: rounded });
    setCardPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setCardPriceErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setCardPriceSavedId(item.id);
    window.setTimeout(() => {
      setCardPriceSavedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
    onNotify(
      'قیمت جدید ثبت شد',
      `قیمت «${item.name}» به ${formatInt(rounded)} ریال به‌روزرسانی شد.`,
      'موجودی اقلام',
      'success'
    );
  };

  const openEditModal = (item: InventoryItem) => {
    setEditItemId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditWeight(String(item.totalWeight));
    setEditOverheadPercent(String(item.overheadPercent ?? 70));
    setEditCommission(String(item.commission ?? 0));
    setEditDeductionDayLimit(String(item.deductionDayLimit ?? 2));
    setEditChargeDayLimit(String(item.chargeDayLimit ?? 0));
    setEditDescription(item.description ?? '');
    setEditProductType(item.productType ?? 'normal');
    setEditIsVisible(item.isVisible ?? true);
    setEditVisibleForSellers(item.visibleForSellers ?? true);
    setEditVisibleForProduction(item.visibleForProduction ?? true);
    setEditHasFrozen(Boolean(item.hasFrozen));
    setEditDisplayOrder(String(item.displayOrder ?? 0));
    setEditError('');
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEditItem) return;
    if (!editName.trim()) {
      setEditError('عنوان محصول نمی‌تواند خالی باشد.');
      return;
    }

    const parsedPrice = parseFlexibleNumber(editPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setEditError('لطفاً قیمت محصول معتبر (صفر یا بزرگ‌تر) وارد کنید.');
      return;
    }

    const parsedWeight = parseFlexibleNumber(editWeight);
    if (!Number.isFinite(parsedWeight) || parsedWeight < 0) {
      setEditError('لطفاً موجودی معتبر (صفر یا بزرگ‌تر) وارد کنید.');
      return;
    }

    const parsedOverhead = parseFlexibleNumber(editOverheadPercent);
    if (!Number.isFinite(parsedOverhead) || parsedOverhead < 0 || parsedOverhead > 100) {
      setEditError('درصد سرشاخه باید عددی بین ۰ تا ۱۰۰ باشد.');
      return;
    }

    const parsedCommission = parseFlexibleNumber(editCommission);
    if (!Number.isFinite(parsedCommission) || parsedCommission < 0) {
      setEditError('مبلغ کمیسیون باید صفر یا بزرگ‌تر باشد.');
      return;
    }

    const parsedDeductionLimit = parseFlexibleNumber(editDeductionDayLimit);
    if (!Number.isFinite(parsedDeductionLimit) || parsedDeductionLimit < 0) {
      setEditError('حد روز کسر باید صفر یا بزرگ‌تر باشد.');
      return;
    }

    const parsedChargeLimit = parseFlexibleNumber(editChargeDayLimit);
    if (!Number.isFinite(parsedChargeLimit) || parsedChargeLimit < 0) {
      setEditError('حد روز شارژ باید صفر یا بزرگ‌تر باشد.');
      return;
    }

    const parsedDisplayOrder = parseFlexibleNumber(editDisplayOrder);
    if (!Number.isFinite(parsedDisplayOrder)) {
      setEditError('ترتیب نمایش باید یک عدد معتبر باشد.');
      return;
    }

    const frozenChanged =
      !activeEditItem.isFrozenVariant &&
      editHasFrozen !== Boolean(activeEditItem.hasFrozen);

    if (frozenChanged && !editHasFrozen) {
      const frozenSibling = items.find(
        (other) =>
          other.parentItemId === activeEditItem.id ||
          other.id === `${activeEditItem.id}-frozen`
      );
      if (frozenSibling && frozenSibling.totalWeight > 0) {
        setEditError(
          `محصول «${frozenSibling.name}» در حال حاضر ${formatKg(frozenSibling.totalWeight)} موجودی دارد. ابتدا موجودی آن را صفر یا کالیبره کنید.`
        );
        return;
      }
    }

    onUpdateItemInline(activeEditItem.id, {
      name: editName.trim(),
      price: parsedPrice,
      totalWeight: parsedWeight,
      overheadPercent: parsedOverhead,
      commission: parsedCommission,
      deductionDayLimit: parsedDeductionLimit,
      chargeDayLimit: parsedChargeLimit,
      description: editDescription,
      productType: editProductType,
      isVisible: editIsVisible,
      visibleForSellers: editVisibleForSellers,
      visibleForProduction: editVisibleForProduction,
      displayOrder: parsedDisplayOrder,
    });
    if (frozenChanged) {
      onToggleFrozen(activeEditItem.id, editHasFrozen);
    }
    setCardPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[activeEditItem.id];
      return next;
    });
    onNotify(
      'محصول ویرایش شد',
      frozenChanged && editHasFrozen
        ? `تغییرات «${editName.trim()}» ذخیره شد و محصول منجمد آن نیز در تب منجمد ایجاد گردید.`
        : `تغییرات «${editName.trim()}» با موفقیت ذخیره شد.`,
      'موجودی اقلام',
      'success'
    );
    setEditItemId(null);
  };

  const openPriorityModal = (item: InventoryItem) => {
    setPriorityItemId(item.id);
    setPriorityLevel(item.salesPriorityLevel ?? 1);
    setPriorityWeight(item.salesPriority > 0 ? String(item.salesPriority) : '');
    setPriorityWeightSource('separate');
    setPriorityNote('');
    setPriorityError('');
  };

  const handleConfirmPriority = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePriorityItem) return;
    const raw = priorityWeight.trim();
    const parsedWeight = raw === '' ? 0 : parseFlexibleNumber(raw);
    if (!Number.isFinite(parsedWeight) || parsedWeight < 0) {
      setPriorityError('لطفاً وزن معتبر (صفر یا بزرگ‌تر) وارد کنید.');
      return;
    }
    if (priorityWeightSource === 'from_stock') {
      if (parsedWeight <= 0) {
        setPriorityError('برای کسر از موجودی فعلی، وزن باید بزرگ‌تر از صفر باشد.');
        return;
      }
      if (parsedWeight > activePriorityItem.totalWeight) {
        setPriorityError(
          `وزن واردشده (${formatKg(parsedWeight)}) بیشتر از موجودی فعلی انبار (${formatKg(activePriorityItem.totalWeight)}) است.`
        );
        return;
      }
    }
    setPriorityError('');
    onUpdateSalesPriority(
      activePriorityItem.id,
      priorityLevel,
      parsedWeight,
      priorityNote,
      priorityWeightSource
    );
    const totalAfterPriority =
      priorityWeightSource === 'from_stock'
        ? Number((activePriorityItem.salesPriority + parsedWeight).toFixed(2))
        : parsedWeight;
    onNotify(
      'اولویت فروش ثبت شد',
      priorityWeightSource === 'from_stock'
        ? `${formatKg(parsedWeight)} از موجودی «${activePriorityItem.name}» کسر و به اولویت ${toPersianDigits(priorityLevel)} اضافه شد (مجموع اولویت: ${formatKg(totalAfterPriority)}).`
        : `کالای «${activePriorityItem.name}» در اولویت ${toPersianDigits(priorityLevel)} با وزن مستقل ${formatKg(parsedWeight)} ثبت شد.`,
      'اولویت فروش',
      'success'
    );
    setPriorityItemId(null);
  };

  const handleClearPriority = () => {
    if (!activePriorityItem) return;
    onUpdateSalesPriority(activePriorityItem.id, null, 0, 'حذف اولویت فروش توسط کاربر');
    onNotify(
      'اولویت فروش حذف شد',
      `اولویت فروش کالای «${activePriorityItem.name}» برداشته شد.`,
      'اولویت فروش',
      'info'
    );
    setPriorityItemId(null);
  };

  const openEmergencyModal = (item: InventoryItem) => {
    setEmergencyItemId(item.id);
    setEmergencyWeight(
      item.emergencySale?.active && item.emergencySale.weightKg > 0
        ? String(item.emergencySale.weightKg)
        : ''
    );
    setEmergencyWeightSource('separate');
    setEmergencySpecialPrice(
      item.emergencySale?.specialPrice
        ? String(item.emergencySale.specialPrice)
        : ''
    );
    setEmergencyNote(item.emergencySale?.note ?? '');
    setEmergencyError('');
  };

  const handleConfirmEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmergencyItem) return;
    const rawWeight = emergencyWeight.trim();
    const parsedWeight = parseFlexibleNumber(rawWeight);
    if (!rawWeight || !Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setEmergencyError('لطفاً وزن معتبر (بزرگ‌تر از صفر) برای فروش اورژانسی وارد کنید.');
      return;
    }

    if (
      emergencyWeightSource === 'from_stock' &&
      parsedWeight > activeEmergencyItem.totalWeight
    ) {
      setEmergencyError(
        `وزن واردشده (${formatKg(parsedWeight)}) بیشتر از موجودی فعلی انبار (${formatKg(activeEmergencyItem.totalWeight)}) است.`
      );
      return;
    }

    let parsedSpecialPrice: number | undefined;
    if (emergencySpecialPrice.trim() !== '') {
      const p = parseFlexibleNumber(emergencySpecialPrice);
      if (!Number.isFinite(p) || p <= 0) {
        setEmergencyError('قیمت فروش اورژانسی باید عدد معتبر بزرگ‌تر از صفر باشد یا خالی بماند.');
        return;
      }
      parsedSpecialPrice = p;
    }

    setEmergencyError('');
    onUpdateEmergencySale(activeEmergencyItem.id, {
      weightKg: parsedWeight,
      specialPrice: parsedSpecialPrice,
      note: emergencyNote,
      weightSource: emergencyWeightSource,
    });
    const existingEmergencyQty = activeEmergencyItem.emergencySale?.active
      ? activeEmergencyItem.emergencySale.weightKg
      : 0;
    const totalAfterEmergency =
      emergencyWeightSource === 'from_stock'
        ? Number((existingEmergencyQty + parsedWeight).toFixed(2))
        : parsedWeight;
    onNotify(
      'فروش اورژانسی ثبت شد',
      emergencyWeightSource === 'from_stock'
        ? `${formatKg(parsedWeight)} از موجودی «${activeEmergencyItem.name}» کسر و به فروش اورژانسی اضافه شد (مجموع: ${formatKg(totalAfterEmergency)}).`
        : `فروش اورژانسی «${activeEmergencyItem.name}» برای ${formatKg(parsedWeight)} فعال شد.`,
      'فروش اورژانسی',
      'warning'
    );
    setEmergencyItemId(null);
  };

  const handleCancelEmergency = () => {
    if (!activeEmergencyItem) return;
    onUpdateEmergencySale(activeEmergencyItem.id, null);
    onNotify(
      'فروش اورژانسی لغو شد',
      `وضعیت فروش اورژانسی کالای «${activeEmergencyItem.name}» غیرفعال شد.`,
      'فروش اورژانسی',
      'info'
    );
    setEmergencyItemId(null);
  };

  const openChargeModal = (item: InventoryItem) => {
    setChargeItemId(item.id);
    setChargeAmount('25');
    setChargeNote('');
    setChargeError('');
  };

  const openCalibrateModal = (item: InventoryItem) => {
    setCalibrateItemId(item.id);
    setCalibrateWeight(String(item.totalWeight));
    setCalibrateNote('');
    setCalibrateError('');
  };

  const openFreezeTransferModal = (sourceItem: InventoryItem) => {
    setFreezeTransferSourceId(sourceItem.id);
    setFreezeTransferWeight('');
    setFreezeTransferNote('');
    setFreezeTransferError('');
  };

  const handleConfirmFreezeTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFreezeSourceItem) return;
    if (activeFreezeSourceItem.totalWeight <= 0) {
      setFreezeTransferError(
        `موجودی فعلی «${activeFreezeSourceItem.name}» صفر است و امکان تبدیل به منجمد وجود ندارد.`
      );
      return;
    }
    const qty = parseFlexibleNumber(freezeTransferWeight);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFreezeTransferError('لطفاً یک عدد معتبر بزرگ‌تر از صفر وارد کنید.');
      return;
    }
    if (qty > activeFreezeSourceItem.totalWeight + 0.0001) {
      setFreezeTransferError(
        `مقدار واردشده نمی‌تواند بیشتر از موجودی فعلی (${formatKg(activeFreezeSourceItem.totalWeight)}) باشد.`
      );
      return;
    }

    const frozenName =
      activeFreezeTargetItem?.name ?? `${activeFreezeSourceItem.name} منجمد`;
    const nextFreshWeight = Math.max(
      0,
      Number((activeFreezeSourceItem.totalWeight - qty).toFixed(2))
    );
    const nextFrozenWeight = Number(
      ((activeFreezeTargetItem?.totalWeight ?? 0) + qty).toFixed(2)
    );

    setFreezeTransferError('');
    onConvertToFrozen(activeFreezeSourceItem.id, qty, freezeTransferNote);
    onNotify(
      'تبدیل به منجمد ثبت شد',
      `${formatKg(qty)} از «${activeFreezeSourceItem.name}» کسر شد (مانده: ${formatKg(nextFreshWeight)}) و به «${frozenName}» اضافه شد (موجودی: ${formatKg(nextFrozenWeight)}).`,
      'تبدیل به منجمد',
      'success'
    );
    setFreezeTransferSourceId(null);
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
    const qty = parseFlexibleNumber(chargeAmount);
    if (!Number.isFinite(qty) || qty <= 0) {
      setChargeError('لطفاً یک عدد معتبر بزرگ‌تر از صفر برای مقدار شارژ وارد کنید.');
      return;
    }
    setChargeError('');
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
    const exact = parseFlexibleNumber(calibrateWeight);
    if (!Number.isFinite(exact) || exact < 0) {
      setCalibrateError('لطفاً یک عدد معتبر (صفر یا بزرگ‌تر) وارد کنید.');
      return;
    }
    setCalibrateError('');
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
            ناموجود:{' '}
            <strong className="text-red-600">
              {toPersianDigits(stats.outOfStockCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            تازه:{' '}
            <strong className="text-[#0f5864]">
              {toPersianDigits(stats.freshCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            منجمد:{' '}
            <strong className="text-sky-700">
              {toPersianDigits(stats.frozenCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            اولویت فروش:{' '}
            <strong className="text-amber-700">
              {toPersianDigits(stats.priorityCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            فروش اورژانسی:{' '}
            <strong className="text-rose-700">
              {toPersianDigits(stats.emergencyCount)}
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

      {/* Main Inventory Controls & Product Cards Container */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Primary Fresh / Frozen Two-Tab Switcher */}
        <div
          role="tablist"
          aria-label="تفکیک محصولات تازه و منجمد"
          className="flex items-center gap-2 border-b border-slate-200 pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTempTab === 'fresh'}
            onClick={() => {
              setActiveTempTab('fresh');
              setExpandedItemId(null);
            }}
            className={`h-10 px-5 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              activeTempTab === 'fresh'
                ? 'bg-[#0f5864] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            <span>تازه</span>
            <span
              className={`text-[11px] tabular-nums ${
                activeTempTab === 'fresh' ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              ({toPersianDigits(freshItems.length)})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTempTab === 'frozen'}
            onClick={() => {
              setActiveTempTab('frozen');
              setExpandedItemId(null);
            }}
            className={`h-10 px-5 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              activeTempTab === 'frozen'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
            }`}
          >
            <Snowflake className="w-4 h-4 shrink-0" />
            <span>منجمد</span>
            <span
              className={`text-[11px] tabular-nums ${
                activeTempTab === 'frozen' ? 'text-white/85' : 'text-sky-700/80'
              }`}
            >
              ({toPersianDigits(frozenItems.length)})
            </span>
          </button>
        </div>

        {/* Top Search & Action Controls Row */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="عنوان محصول یا گروه را جستجو کنید..."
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

        {/* Category Tabs Bar + Stock State Quick Filter */}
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
                      ? 'bg-[#0f5864] text-white font-bold'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/85 font-semibold'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Segmented Status Filter */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto shrink-0">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'in_stock', label: 'موجود' },
                {
                  id: 'out_of_stock',
                  label: `ناموجود (${toPersianDigits(tabStats.outOfStockCount)})`,
                },
                {
                  id: 'priority',
                  label: `اولویت فروش (${toPersianDigits(tabStats.priorityCount)})`,
                },
                {
                  id: 'emergency',
                  label: `فروش اورژانسی (${toPersianDigits(tabStats.emergencyCount)})`,
                },
              ] as Array<{ id: StockStatusFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStockFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  stockFilter === opt.id
                    ? opt.id === 'out_of_stock'
                      ? 'bg-red-600 text-white'
                      : opt.id === 'priority'
                        ? 'bg-amber-600 text-white'
                        : opt.id === 'emergency'
                          ? 'bg-rose-600 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                    : opt.id === 'out_of_stock'
                      ? 'text-red-700 hover:text-red-800'
                      : opt.id === 'priority'
                        ? 'text-amber-700 hover:text-amber-800'
                        : opt.id === 'emergency'
                          ? 'text-rose-700 hover:text-rose-800'
                          : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        {filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50 space-y-2.5">
            {activeTempTab === 'frozen' && frozenItems.length === 0 ? (
              <>
                <p className="text-sm font-bold text-slate-700">
                  هنوز هیچ محصول منجمدی ثبت نشده است.
                </p>
                <p className="text-xs text-slate-500">
                  در تب «تازه» روی کارت محصول مورد نظر کلیک کنید و دکمه «منجمد» را فعال نمایید تا نسخه منجمد آن در این تب نمایش داده شود.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTempTab('fresh')}
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors"
                  >
                    رفتن به تب تازه
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-700">
                  هیچ کالایی با فیلتر انتخاب‌شده در تب «
                  {activeTempTab === 'fresh' ? 'تازه' : 'منجمد'}» یافت نشد.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('همه اقلام');
                      setStockFilter('all');
                    }}
                    className="px-4 py-2 rounded-lg text-xs font-bold text-[#0f5864] bg-[#0f5864]/10 hover:bg-[#0f5864] hover:text-white transition-colors"
                  >
                    نمایش همه اقلام این تب
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 items-start">
            {filteredItems.map((item) => {
              const isZeroStock = item.totalWeight <= 0;
              const isExpanded = expandedItemId === item.id;
              const priorityInfo = item.salesPriorityLevel
                ? getPriorityStyle(item.salesPriorityLevel)
                : null;
              const hasEmergencySale = Boolean(item.emergencySale?.active);
              const isFrozenItem = Boolean(item.isFrozenVariant);
              const frozenSibling =
                !isFrozenItem && item.hasFrozen
                  ? items.find(
                      (other) =>
                        other.parentItemId === item.id ||
                        other.id === `${item.id}-frozen`
                    ) ?? null
                  : null;
              const parentFreshItem =
                isFrozenItem && item.parentItemId
                  ? items.find((other) => other.id === item.parentItemId) ?? null
                  : null;

              return (
                <article
                  key={item.id}
                  onClick={() => handleToggleCard(item.id)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleToggleCard(item.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  className={`group rounded-xl border p-4 text-right transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] ${
                    hasEmergencySale
                      ? isExpanded
                        ? 'bg-rose-50/75 border-rose-400 border-r-4 border-r-rose-600'
                        : 'bg-rose-50/45 border-rose-300 border-r-4 border-r-rose-500 hover:border-rose-400'
                      : priorityInfo
                        ? isExpanded
                          ? 'bg-amber-50/75 border-amber-400 border-r-4 border-r-amber-600'
                          : 'bg-amber-50/45 border-amber-300 border-r-4 border-r-amber-500 hover:border-amber-400'
                        : isExpanded
                          ? 'bg-slate-50/70 border-[#0f5864]/55'
                          : isFrozenItem
                            ? 'bg-sky-50/25 border-sky-200/90 hover:border-sky-300'
                            : isZeroStock
                              ? 'bg-white border-red-200 hover:border-red-300'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/35'
                  }`}
                >
                  {/* Card Top: Quiet Group Metadata + Product Name + Expand Chevron */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-600">
                          {item.group}
                        </span>
                        {isFrozenItem && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-sky-700 inline-flex items-center gap-1">
                              <Snowflake className="w-3 h-3 shrink-0" />
                              محصول منجمد
                            </span>
                          </>
                        )}
                        {!isFrozenItem && item.hasFrozen && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-sky-700 inline-flex items-center gap-1 tabular-nums">
                              <Snowflake className="w-3 h-3 shrink-0" />
                              منجمد دارد
                              {frozenSibling
                                ? ` (${formatKg(frozenSibling.totalWeight)})`
                                : ''}
                            </span>
                          </>
                        )}
                        {priorityInfo && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-amber-700 inline-flex items-center gap-1 tabular-nums">
                              <Flag className="w-3 h-3 shrink-0 fill-amber-500/20" />
                              {priorityInfo.shortLabel}
                            </span>
                          </>
                        )}
                        {hasEmergencySale && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-rose-700 inline-flex items-center gap-1">
                              <Flame className="w-3 h-3 shrink-0 fill-rose-500/20" />
                              فروش اورژانسی
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="text-[15px] font-bold text-slate-900 leading-snug inline-flex items-center gap-1.5">
                        {hasEmergencySale && (
                          <Flame className="w-4 h-4 text-rose-600 fill-rose-500/20 shrink-0" />
                        )}
                        {priorityInfo && (
                          <Flag className="w-4 h-4 text-amber-600 fill-amber-500/20 shrink-0" />
                        )}
                        <span>{item.name}</span>
                      </h2>

                      {isZeroStock && (
                        <div className="text-[11px] font-bold text-red-600 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>ناموجود — آلارم فروش فعال</span>
                        </div>
                      )}
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 ${
                        isExpanded
                          ? 'bg-[#0f5864] text-white rotate-180'
                          : 'text-slate-400 group-hover:text-slate-700 group-hover:bg-slate-100'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Card Core Metrics: Row 1 (Editable Price | Current Weight) */}
                  <div className="mt-3.5 pt-3 border-t border-slate-200/80 grid grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)] gap-2.5 items-start">
                    <div
                      className="min-w-0"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === ' ') e.stopPropagation();
                      }}
                    >
                      <div className="text-[11px] text-slate-500">قیمت (ریال)</div>
                      <form
                        noValidate
                        onSubmit={(e) => handleSaveCardBoxPrice(e, item)}
                        className="mt-1 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          inputMode="numeric"
                          dir="ltr"
                          value={cardPriceDrafts[item.id] ?? String(item.price)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCardPriceDrafts((prev) => ({
                              ...prev,
                              [item.id]: val,
                            }));
                            if (cardPriceErrors[item.id]) {
                              setCardPriceErrors((prev) => {
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                            }
                          }}
                          aria-label={`قیمت ${item.name} (ریال)`}
                          className="flex-1 min-w-0 h-8 px-2 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0f5864] focus:ring-1 focus:ring-[#0f5864]/20"
                        />
                        <button
                          type="submit"
                          className={`h-8 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                            cardPriceSavedId === item.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0f5864] hover:bg-[#0b434d] text-white'
                          }`}
                        >
                          {cardPriceSavedId === item.id ? (
                            <>
                              <Check className="w-3 h-3 shrink-0" />
                              <span>ثبت شد</span>
                            </>
                          ) : (
                            <span>ثبت</span>
                          )}
                        </button>
                      </form>
                      {cardPriceErrors[item.id] && (
                        <p className="mt-1 text-[10px] font-bold text-red-600">
                          {cardPriceErrors[item.id]}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 border-r border-slate-200/80 pr-2.5">
                      <div className="text-[11px] text-slate-500">
                        {isFrozenItem ? 'وزن منجمد انبار' : 'وزن کل انبار'}
                      </div>
                      <div
                        className={`text-xs sm:text-[13px] font-bold tabular-nums mt-1.5 truncate ${
                          isZeroStock
                            ? 'text-red-600'
                            : isFrozenItem
                              ? 'text-sky-800'
                              : 'text-slate-900'
                        }`}
                      >
                        {formatKg(item.totalWeight)}
                      </div>
                    </div>
                  </div>

                  {/* Card Quick Sales Controls: Row 2 (اولویت فروش | فروش اورژانسی) */}
                  <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 grid grid-cols-2 gap-2 items-stretch">
                    {/* اولویت فروش */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPriorityModal(item);
                      }}
                      title="کلیک برای تعیین سطح اولویت فروش و تخصیص وزن از موجودی یا مستقل"
                      className={`text-right rounded-lg border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] ${
                        priorityInfo
                          ? 'bg-amber-100/80 border-amber-300 hover:border-amber-400'
                          : 'bg-slate-50/70 border-slate-200/80 hover:border-[#0f5864]/45 hover:bg-[#0f5864]/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-600">
                        <span
                          className={`truncate font-bold ${
                            priorityInfo ? 'text-amber-900' : 'text-slate-500'
                          }`}
                        >
                          اولویت فروش
                        </span>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                            priorityInfo
                              ? 'bg-amber-500 text-white'
                              : 'text-slate-400'
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-bold tabular-nums truncate">
                        {priorityInfo ? (
                          <span className={priorityInfo.textClass}>
                            {priorityInfo.shortLabel}
                            {item.salesPriority > 0
                              ? ` · ${formatKg(item.salesPriority)}`
                              : ''}
                          </span>
                        ) : item.salesPriority > 0 ? (
                          <span className="text-slate-700">
                            {formatKg(item.salesPriority)}
                          </span>
                        ) : (
                          <span className="text-[#0f5864] font-semibold">
                            تعیین اولویت
                          </span>
                        )}
                      </div>
                    </button>

                    {/* فروش اورژانسی */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEmergencyModal(item);
                      }}
                      title="کلیک برای ثبت یا مدیریت فروش اورژانسی این کالا"
                      className={`text-right rounded-lg border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 ${
                        hasEmergencySale
                          ? 'bg-rose-100/80 border-rose-300 hover:border-rose-400'
                          : 'bg-slate-50/70 border-slate-200/80 hover:border-rose-300 hover:bg-rose-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-600">
                        <span
                          className={`truncate font-bold ${
                            hasEmergencySale ? 'text-rose-900' : 'text-slate-500'
                          }`}
                        >
                          فروش اورژانسی
                        </span>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                            hasEmergencySale
                              ? 'bg-rose-600 text-white'
                              : 'text-slate-400'
                          }`}
                        >
                          <Flame className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-bold tabular-nums truncate">
                        {hasEmergencySale && item.emergencySale ? (
                          <span className="text-rose-700">
                            فعال · {formatKg(item.emergencySale.weightKg)}
                          </span>
                        ) : (
                          <span className="text-rose-700/85 font-semibold">
                            ثبت اورژانسی
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  {/* Expanded Actions Tray (Revealed on Card Click) */}
                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3.5 pt-3.5 border-t border-slate-200 space-y-2"
                    >
                      {/* Top Row: شارژ | کالیبره */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openChargeModal(item)}
                          className="h-10 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>شارژ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openCalibrateModal(item)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-sky-500 hover:text-sky-700 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          <span>کالیبره</span>
                        </button>
                      </div>

                      {/* Bottom Row: ویرایش | تاریخچه (+ تبدیل به منجمد when enabled) */}
                      <div
                        className={`grid gap-1.5 ${
                          !isFrozenItem && item.hasFrozen
                            ? 'grid-cols-3'
                            : 'grid-cols-2 gap-2'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="h-10 px-2 rounded-lg border border-slate-200 bg-white hover:border-[#0f5864] hover:text-[#0f5864] text-slate-700 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>ویرایش</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setHistoryItemId(item.id)}
                          className="h-10 px-2 rounded-lg border border-slate-200 bg-white hover:border-slate-400 hover:text-slate-900 text-slate-700 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <History className="w-3.5 h-3.5 shrink-0" />
                          <span>تاریخچه</span>
                        </button>

                        {!isFrozenItem && item.hasFrozen && (
                          <button
                            type="button"
                            onClick={() => openFreezeTransferModal(item)}
                            title={
                              frozenSibling
                                ? `تبدیل به منجمد (موجودی منجمد فعلی: ${formatKg(frozenSibling.totalWeight)})`
                                : 'تبدیل به منجمد'
                            }
                            className="h-10 px-2 rounded-lg border border-sky-200 bg-sky-50/85 hover:bg-sky-600 text-sky-800 hover:text-white hover:border-sky-600 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">تبدیل به منجمد</span>
                          </button>
                        )}
                      </div>

                      {isFrozenItem && (
                        <button
                          type="button"
                          disabled={!parentFreshItem}
                          onClick={() => {
                            if (parentFreshItem) {
                              openFreezeTransferModal(parentFreshItem);
                            }
                          }}
                          title={
                            parentFreshItem
                              ? `انتقال وزن از «${parentFreshItem.name}» به این کالای منجمد`
                              : 'کالای تازه مرتبط یافت نشد'
                          }
                          className="w-full h-9 px-3 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white hover:border-sky-600 disabled:opacity-50 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                          <span>تبدیل از تازه</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== MODAL: تبدیل به منجمد ==================== */}
      {activeFreezeSourceItem && (() => {
        const frozenTargetName =
          activeFreezeTargetItem?.name ?? `${activeFreezeSourceItem.name} منجمد`;
        const currentFresh = activeFreezeSourceItem.totalWeight;
        const currentFrozen = activeFreezeTargetItem?.totalWeight ?? 0;
        const parsedQty = parseFlexibleNumber(freezeTransferWeight);
        const isQtyValid =
          Number.isFinite(parsedQty) &&
          parsedQty > 0 &&
          parsedQty <= currentFresh + 0.0001;
        const nextFresh = isQtyValid
          ? Math.max(0, Number((currentFresh - parsedQty).toFixed(2)))
          : currentFresh;
        const nextFrozen = isQtyValid
          ? Number((currentFrozen + parsedQty).toFixed(2))
          : currentFrozen;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`تبدیل به منجمد ${activeFreezeSourceItem.name}`}
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFreezeTransferSourceId(null);
            }}
          >
            <form
              noValidate
              onSubmit={handleConfirmFreezeTransfer}
              className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-sky-950">
                  <Snowflake className="w-4 h-4 text-sky-600 shrink-0" />
                  <h2 className="text-sm font-bold truncate">
                    تبدیل به منجمد — {activeFreezeSourceItem.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFreezeTransferSourceId(null)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-sky-700 hover:bg-sky-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                {/* Current Stocks Summary */}
                <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                  <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] text-slate-500 truncate">
                      {activeFreezeSourceItem.name}
                    </div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        currentFresh <= 0 ? 'text-red-600' : 'text-slate-900'
                      }`}
                    >
                      {formatKg(currentFresh)}
                    </div>
                  </div>
                  <div className="px-3 py-2.5 rounded-xl bg-sky-50/70 border border-sky-200">
                    <div className="text-[11px] text-sky-700 truncate">
                      {frozenTargetName}
                    </div>
                    <div className="text-sm font-bold text-sky-900 mt-0.5">
                      {formatKg(currentFrozen)}
                    </div>
                  </div>
                </div>

                {currentFresh <= 0 ? (
                  <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-2 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      موجودی فعلی «{activeFreezeSourceItem.name}» صفر است. برای تبدیل به منجمد ابتدا موجودی کالا را شارژ کنید.
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-slate-700">
                          وزن تبدیل به منجمد (کیلوگرم)
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setFreezeTransferWeight(String(currentFresh));
                            setFreezeTransferError('');
                          }}
                          className="text-[11px] font-bold text-sky-700 hover:text-sky-800 underline underline-offset-2 tabular-nums"
                        >
                          کل موجودی ({formatKg(currentFresh)})
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        autoFocus
                        dir="ltr"
                        placeholder={`حداکثر ${currentFresh}`}
                        value={freezeTransferWeight}
                        onChange={(e) => {
                          setFreezeTransferWeight(e.target.value);
                          if (freezeTransferError) setFreezeTransferError('');
                        }}
                        className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {[10, 20, 50, 80, 100]
                          .filter((preset) => preset <= currentFresh)
                          .map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setFreezeTransferWeight(String(preset));
                                setFreezeTransferError('');
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-600 hover:text-white transition-colors tabular-nums"
                            >
                              {toPersianDigits(preset)} کیلو
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-bold text-slate-700">
                        توضیحات تبدیل (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={freezeTransferNote}
                        onChange={(e) => setFreezeTransferNote(e.target.value)}
                        placeholder="مثلاً: انتقال پارت اضافه به تونل انجماد..."
                        className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
                      />
                    </div>

                    {/* Live Before/After Transfer Preview */}
                    {isQtyValid && (
                      <div className="px-3.5 py-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 space-y-1.5 tabular-nums">
                        <div className="text-[11px] font-bold text-sky-800">
                          موجودی پس از تبدیل:
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="truncate ml-2">
                            {activeFreezeSourceItem.name}:
                          </span>
                          <span className="shrink-0">
                            <span className="text-slate-500">
                              {formatKg(currentFresh)}
                            </span>{' '}
                            ← <strong className="text-slate-900">{formatKg(nextFresh)}</strong>
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="truncate ml-2">{frozenTargetName}:</span>
                          <span className="shrink-0">
                            <span className="text-slate-500">
                              {formatKg(currentFrozen)}
                            </span>{' '}
                            ← <strong className="text-sky-800">{formatKg(nextFrozen)}</strong>
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {freezeTransferError && (
                  <p className="text-[11px] font-bold text-red-600">
                    {freezeTransferError}
                  </p>
                )}
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFreezeTransferSourceId(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={currentFresh <= 0}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  ثبت تبدیل به منجمد
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MODAL: اولویت فروش ==================== */}
      {activePriorityItem && (() => {
        const parsedPriorityQty = parseFlexibleNumber(priorityWeight);
        const showPriorityPreview =
          priorityWeightSource === 'from_stock' &&
          Number.isFinite(parsedPriorityQty) &&
          parsedPriorityQty > 0 &&
          parsedPriorityQty <= activePriorityItem.totalWeight;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`اولویت فروش ${activePriorityItem.name}`}
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPriorityItemId(null);
            }}
          >
            <form
              noValidate
              onSubmit={handleConfirmPriority}
              className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            >
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Flag className="w-4 h-4 text-amber-600 shrink-0" />
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    اولویت فروش — {activePriorityItem.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPriorityItemId(null)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
                {/* Current Warehouse Stock & Priority Summary */}
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">موجودی فعلی انبار:</span>
                    <strong className="text-slate-900">
                      {formatKg(activePriorityItem.totalWeight)}
                    </strong>
                  </div>
                  {activePriorityItem.salesPriority > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">وزن فعلی اولویت فروش:</span>
                      <strong className="text-amber-700">
                        {formatKg(activePriorityItem.salesPriority)}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Priority Rank Selector: 1 | 2 | 3 */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    انتخاب سطح اولویت فروش
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as SalesPriorityLevel[]).map((lvl) => {
                      const style = getPriorityStyle(lvl);
                      const isSelected = priorityLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setPriorityLevel(lvl)}
                          className={`py-2.5 px-2 rounded-xl border text-center transition-colors ${
                            isSelected
                              ? style.activeBtnClass
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-bold">{style.label}</div>
                          <div
                            className={`text-[10px] mt-0.5 ${
                              isSelected ? 'text-white/85' : 'text-slate-500'
                            }`}
                          >
                            {lvl === 1 ? 'فوری' : lvl === 2 ? 'متوسط' : 'عادی'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Weight Source Selector: Separate vs From Current Stock */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">
                    منبع وزن اولویت فروش
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="منبع وزن اولویت فروش"
                    className="grid grid-cols-2 gap-2"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={priorityWeightSource === 'separate'}
                      onClick={() => {
                        setPriorityWeightSource('separate');
                        setPriorityError('');
                        if (
                          priorityWeight === '' &&
                          activePriorityItem.salesPriority > 0
                        ) {
                          setPriorityWeight(String(activePriorityItem.salesPriority));
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-colors ${
                        priorityWeightSource === 'separate'
                          ? 'bg-[#0f5864]/8 border-[#0f5864] text-[#0f5864]'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">جدا از موجودی فعلی</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        بدون کسر از موجودی انبار
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={priorityWeightSource === 'from_stock'}
                      disabled={activePriorityItem.totalWeight <= 0}
                      onClick={() => {
                        setPriorityWeightSource('from_stock');
                        setPriorityError('');
                        if (
                          activePriorityItem.salesPriority > 0 &&
                          priorityWeight === String(activePriorityItem.salesPriority)
                        ) {
                          setPriorityWeight('');
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        priorityWeightSource === 'from_stock'
                          ? 'bg-amber-50 border-amber-500 text-amber-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">از موجودی فعلی</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        کسر از موجودی و افزودن به اولویت
                      </div>
                    </button>
                  </div>
                </div>

                {/* Weight Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold text-slate-700">
                      {priorityWeightSource === 'from_stock'
                        ? activePriorityItem.salesPriority > 0
                          ? 'مقدار کسر از موجودی و افزودن به اولویت (کیلوگرم)'
                          : 'وزن اولویت فروش (کیلوگرم — کسر از موجودی فعلی)'
                        : 'وزن اولویت فروش (کیلوگرم — جدا از موجودی فعلی)'}
                    </label>
                    {priorityWeightSource === 'from_stock' &&
                      activePriorityItem.totalWeight > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPriorityWeight(String(activePriorityItem.totalWeight));
                            setPriorityError('');
                          }}
                          className="text-[11px] font-bold text-[#0f5864] hover:underline shrink-0"
                        >
                          کل موجودی
                        </button>
                      )}
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    dir="ltr"
                    placeholder={
                      priorityWeightSource === 'from_stock'
                        ? `حداکثر ${activePriorityItem.totalWeight} کیلو`
                        : 'مثلاً: 30 یا 15.5'
                    }
                    value={priorityWeight}
                    onChange={(e) => {
                      setPriorityWeight(e.target.value);
                      if (priorityError) setPriorityError('');
                    }}
                    className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                  {priorityError && (
                    <p className="text-[11px] font-bold text-red-600">
                      {priorityError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[10, 20, 30, 50, 100].map((preset) => {
                      const disabledPreset =
                        priorityWeightSource === 'from_stock' &&
                        preset > activePriorityItem.totalWeight;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={disabledPreset}
                          onClick={() => {
                            setPriorityWeight(String(preset));
                            setPriorityError('');
                          }}
                          className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-600 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors tabular-nums"
                        >
                          {toPersianDigits(preset)} کیلو
                        </button>
                      );
                    })}
                  </div>
                </div>

                {showPriorityPreview && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span>موجودی انبار پس از کسر:</span>
                      <span>
                        <span className="text-slate-500">
                          {formatKg(activePriorityItem.totalWeight)}
                        </span>
                        {' ← '}
                        <strong className="text-slate-900">
                          {formatKg(
                            Number(
                              (
                                activePriorityItem.totalWeight - parsedPriorityQty
                              ).toFixed(2)
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>وزن اولویت فروش پس از افزودن:</span>
                      <span>
                        <span className="text-slate-500">
                          {formatKg(activePriorityItem.salesPriority)}
                        </span>
                        {' ← '}
                        <strong className="text-amber-800">
                          {formatKg(
                            Number(
                              (
                                activePriorityItem.salesPriority + parsedPriorityQty
                              ).toFixed(2)
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Optional Note */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    توضیحات اولویت فروش (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={priorityNote}
                    onChange={(e) => setPriorityNote(e.target.value)}
                    placeholder="مثلاً: فروش فوری پارت صبح تا ظهر..."
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                </div>
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                {activePriorityItem.salesPriorityLevel ||
                activePriorityItem.salesPriority > 0 ? (
                  <button
                    type="button"
                    onClick={handleClearPriority}
                    className="px-3 py-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>حذف اولویت</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPriorityItemId(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                  >
                    ثبت اولویت فروش
                  </button>
                </div>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MODAL: فروش اورژانسی ==================== */}
      {activeEmergencyItem && (() => {
        const existingEmergencyQty = activeEmergencyItem.emergencySale?.active
          ? activeEmergencyItem.emergencySale.weightKg
          : 0;
        const parsedEmergencyQty = parseFlexibleNumber(emergencyWeight);
        const showEmergencyPreview =
          emergencyWeightSource === 'from_stock' &&
          Number.isFinite(parsedEmergencyQty) &&
          parsedEmergencyQty > 0 &&
          parsedEmergencyQty <= activeEmergencyItem.totalWeight;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`فروش اورژانسی ${activeEmergencyItem.name}`}
            className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEmergencyItemId(null);
            }}
          >
            <form
              noValidate
              onSubmit={handleConfirmEmergency}
              className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            >
              <div className="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0 text-rose-900">
                  <Flame className="w-4 h-4 text-rose-600 shrink-0" />
                  <h2 className="text-sm font-bold truncate">
                    فروش اورژانسی — {activeEmergencyItem.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEmergencyItemId(null)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-700 hover:bg-rose-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">موجودی فعلی انبار:</span>
                    <strong className="text-slate-900">
                      {formatKg(activeEmergencyItem.totalWeight)}
                    </strong>
                  </div>
                  {existingEmergencyQty > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">وزن فعلی فروش اورژانسی:</span>
                      <strong className="text-rose-700">
                        {formatKg(existingEmergencyQty)}
                      </strong>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">قیمت پایه فعلی:</span>
                    <strong className="text-slate-900">
                      {formatInt(activeEmergencyItem.price)} ریال
                    </strong>
                  </div>
                </div>

                {/* Weight Source Selector: Separate vs From Current Stock */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-700">
                    منبع وزن فروش اورژانسی
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="منبع وزن فروش اورژانسی"
                    className="grid grid-cols-2 gap-2"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={emergencyWeightSource === 'separate'}
                      onClick={() => {
                        setEmergencyWeightSource('separate');
                        setEmergencyError('');
                        if (emergencyWeight === '' && existingEmergencyQty > 0) {
                          setEmergencyWeight(String(existingEmergencyQty));
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-colors ${
                        emergencyWeightSource === 'separate'
                          ? 'bg-[#0f5864]/8 border-[#0f5864] text-[#0f5864]'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">جدا از موجودی فعلی</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        بدون کسر از موجودی انبار
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={emergencyWeightSource === 'from_stock'}
                      disabled={activeEmergencyItem.totalWeight <= 0}
                      onClick={() => {
                        setEmergencyWeightSource('from_stock');
                        setEmergencyError('');
                        if (
                          existingEmergencyQty > 0 &&
                          emergencyWeight === String(existingEmergencyQty)
                        ) {
                          setEmergencyWeight('');
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        emergencyWeightSource === 'from_stock'
                          ? 'bg-rose-50 border-rose-500 text-rose-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">از موجودی فعلی</div>
                      <div className="text-[10px] opacity-80 mt-0.5">
                        کسر از موجودی و افزودن به اورژانسی
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block font-bold text-slate-700">
                      {emergencyWeightSource === 'from_stock'
                        ? existingEmergencyQty > 0
                          ? 'مقدار کسر از موجودی و افزودن به فروش اورژانسی (کیلوگرم)'
                          : 'وزن فروش اورژانسی (کیلوگرم — کسر از موجودی فعلی)'
                        : 'وزن فروش اورژانسی (کیلوگرم — جدا از موجودی فعلی)'}
                    </label>
                    {emergencyWeightSource === 'from_stock' &&
                      activeEmergencyItem.totalWeight > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setEmergencyWeight(String(activeEmergencyItem.totalWeight));
                            setEmergencyError('');
                          }}
                          className="text-[11px] font-bold text-rose-700 hover:underline shrink-0"
                        >
                          کل موجودی
                        </button>
                      )}
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    dir="ltr"
                    placeholder={
                      emergencyWeightSource === 'from_stock'
                        ? `حداکثر ${activeEmergencyItem.totalWeight} کیلو`
                        : 'مثلاً: 20 یا 12.5'
                    }
                    value={emergencyWeight}
                    onChange={(e) => {
                      setEmergencyWeight(e.target.value);
                      if (emergencyError) setEmergencyError('');
                    }}
                    className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[5, 10, 20, 30, 50].map((preset) => {
                      const disabledPreset =
                        emergencyWeightSource === 'from_stock' &&
                        preset > activeEmergencyItem.totalWeight;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={disabledPreset}
                          onClick={() => {
                            setEmergencyWeight(String(preset));
                            setEmergencyError('');
                          }}
                          className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors tabular-nums"
                        >
                          {toPersianDigits(preset)} کیلو
                        </button>
                      );
                    })}
                  </div>
                </div>

                {showEmergencyPreview && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 space-y-1.5 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span>موجودی انبار پس از کسر:</span>
                      <span>
                        <span className="text-slate-500">
                          {formatKg(activeEmergencyItem.totalWeight)}
                        </span>
                        {' ← '}
                        <strong className="text-slate-900">
                          {formatKg(
                            Number(
                              (
                                activeEmergencyItem.totalWeight - parsedEmergencyQty
                              ).toFixed(2)
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>فروش اورژانسی پس از افزودن:</span>
                      <span>
                        <span className="text-slate-500">
                          {formatKg(existingEmergencyQty)}
                        </span>
                        {' ← '}
                        <strong className="text-rose-700">
                          {formatKg(
                            Number(
                              (existingEmergencyQty + parsedEmergencyQty).toFixed(2)
                            )
                          )}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    قیمت فروش اورژانسی — ریال (اختیاری)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    placeholder={`در صورت خالی بودن: ${activeEmergencyItem.price}`}
                    value={emergencySpecialPrice}
                    onChange={(e) => {
                      setEmergencySpecialPrice(e.target.value);
                      if (emergencyError) setEmergencyError('');
                    }}
                    className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    علت / توضیحات فروش اورژانسی (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={emergencyNote}
                    onChange={(e) => setEmergencyNote(e.target.value)}
                    placeholder="مثلاً: نیاز به خروج سریع بار تا پایان امروز..."
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600"
                  />
                </div>

                {emergencyError && (
                  <p className="text-[11px] font-bold text-red-600">
                    {emergencyError}
                  </p>
                )}
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                {activeEmergencyItem.emergencySale?.active ? (
                  <button
                    type="button"
                    onClick={handleCancelEmergency}
                    className="px-3 py-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>لغو اورژانسی</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEmergencyItemId(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors whitespace-nowrap"
                  >
                    ثبت فروش اورژانسی
                  </button>
                </div>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MODAL: ویرایش محصول ==================== */}
      {activeEditItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ویرایش محصول ${activeEditItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditItemId(null);
          }}
        >
          <form
            noValidate
            onSubmit={handleConfirmEdit}
            className="bg-white w-full max-w-xl rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh]"
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Pencil className="w-4 h-4 text-[#0f5864] shrink-0" />
                <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                  ویرایش محصول
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
              {/* عنوان محصول */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  عنوان محصول
                </label>
                <input
                  type="text"
                  autoFocus
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full h-10 px-3 text-xs sm:text-[13px] font-bold text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                />
              </div>

              {/* قیمت محصول + موجودی + درصد سرشاخه + مبلغ کمیسیون */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    قیمت محصول
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={editPrice}
                      onChange={(e) => {
                        setEditPrice(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-11 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      ریال
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    موجودی
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={editWeight}
                      onChange={(e) => {
                        setEditWeight(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-11 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      کیلو
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    درصد سرشاخه
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={editOverheadPercent}
                      onChange={(e) => {
                        setEditOverheadPercent(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-9 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-xs font-bold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      ٪
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    مبلغ کمیسیون
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={editCommission}
                      onChange={(e) => {
                        setEditCommission(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-11 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      ریال
                    </span>
                  </div>
                </div>
              </div>

              {/* حد روز کسر + حد روز شارژ */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    حد روز کسر
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={editDeductionDayLimit}
                      onChange={(e) => {
                        setEditDeductionDayLimit(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-10 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      روز
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700">
                    حد روز شارژ
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={editChargeDayLimit}
                      onChange={(e) => {
                        setEditChargeDayLimit(e.target.value);
                        if (editError) setEditError('');
                      }}
                      className="w-full h-10 pl-3 pr-10 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15"
                    />
                    <span className="text-[11px] font-semibold text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      روز
                    </span>
                  </div>
                </div>
              </div>

              {/* توضیحات */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  توضیحات
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="توضیحات را وارد کنید"
                  className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/15 resize-y"
                />
              </div>

              {/* نوع محصول (عادی | ترکیبی | تجمیعی) */}
              <div className="space-y-1.5">
                <div className="font-bold text-slate-700">نوع محصول</div>
                <div
                  role="radiogroup"
                  aria-label="نوع محصول"
                  className="grid grid-cols-3 gap-2"
                >
                  {(
                    [
                      { value: 'normal', label: 'عادی' },
                      { value: 'combo', label: 'ترکیبی' },
                      { value: 'aggregate', label: 'تجمیعی' },
                    ] as Array<{ value: InventoryProductType; label: string }>
                  ).map((opt) => {
                    const selected = editProductType === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#0f5864]/8 border-[#0f5864] text-[#0f5864]'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="edit-product-type"
                          value={opt.value}
                          checked={selected}
                          onChange={() => setEditProductType(opt.value)}
                          className="accent-[#0f5864] w-3.5 h-3.5"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* تنظیمات نمایش، منجمد و ترتیب نمایش */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        label: 'نمایش',
                        checked: editIsVisible,
                        activeClass: 'bg-[#0f5864]',
                        onToggle: () => setEditIsVisible((v) => !v),
                      },
                      {
                        label: 'نمایش برای فروشندگان',
                        checked: editVisibleForSellers,
                        activeClass: 'bg-[#0f5864]',
                        onToggle: () => setEditVisibleForSellers((v) => !v),
                      },
                      {
                        label: 'نمایش برای تولید',
                        checked: editVisibleForProduction,
                        activeClass: 'bg-[#0f5864]',
                        onToggle: () => setEditVisibleForProduction((v) => !v),
                      },
                      ...(!activeEditItem.isFrozenVariant
                        ? [
                            {
                              label: 'محصول منجمد دارد',
                              checked: editHasFrozen,
                              activeClass: 'bg-sky-600',
                              onToggle: () => {
                                setEditHasFrozen((v) => !v);
                                if (editError) setEditError('');
                              },
                            },
                          ]
                        : []),
                    ] as ReadonlyArray<{
                      label: string;
                      checked: boolean;
                      activeClass: string;
                      onToggle: () => void;
                    }>
                  ).map((toggle) => (
                    <div
                      key={toggle.label}
                      className={`flex items-center justify-between gap-2 bg-white border rounded-lg px-3 py-2 ${
                        toggle.label === 'محصول منجمد دارد' && toggle.checked
                          ? 'border-sky-300 bg-sky-50/40'
                          : 'border-slate-200'
                      }`}
                    >
                      <span className="text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5">
                        {toggle.label === 'محصول منجمد دارد' && (
                          <Snowflake className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        )}
                        {toggle.label}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={toggle.checked}
                        aria-label={toggle.label}
                        onClick={toggle.onToggle}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          toggle.checked ? toggle.activeClass : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                            toggle.checked ? '-translate-x-4.5' : '-translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/70">
                  <label
                    htmlFor="edit-display-order-input"
                    className="font-bold text-slate-700"
                  >
                    ترتیب نمایش
                  </label>
                  <input
                    id="edit-display-order-input"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={editDisplayOrder}
                    onChange={(e) => {
                      setEditDisplayOrder(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="w-28 h-9 px-3 text-sm font-bold tabular-nums text-center bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                </div>
              </div>

              {editError && (
                <p className="text-[11px] font-bold text-red-600">{editError}</p>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditItemId(null)}
                className="h-10 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors whitespace-nowrap"
              >
                ویرایش محصول
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: شارژ موجودی ==================== */}
      {activeChargeItem && (() => {
        const parsedChargeQty = parseFlexibleNumber(chargeAmount);
        const isChargeValid = Number.isFinite(parsedChargeQty) && parsedChargeQty > 0;
        return (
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
              noValidate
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
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    dir="ltr"
                    placeholder="مثلاً: 25 یا 12.5"
                    value={chargeAmount}
                    onChange={(e) => {
                      setChargeAmount(e.target.value);
                      if (chargeError) setChargeError('');
                    }}
                    className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                  {chargeError && (
                    <p className="text-[11px] font-bold text-red-600">
                      {chargeError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {[10, 25, 50, 100].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setChargeAmount(String(preset));
                          setChargeError('');
                        }}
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

                {isChargeValid && (
                  <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between tabular-nums">
                    <span>موجودی نهایی پس از شارژ:</span>
                    <strong className="text-sm">
                      {formatKg(
                        Number(
                          (
                            activeChargeItem.totalWeight + parsedChargeQty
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
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  ثبت شارژ موجودی
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* ==================== MODAL: کالیبره وزن ==================== */}
      {activeCalibrateItem && (() => {
        const parsedCalibrate = parseFlexibleNumber(calibrateWeight);
        return (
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
              noValidate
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
                        setCalibrateError('');
                      }}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700 underline underline-offset-2"
                    >
                      صفر کردن موجودی (۰ کیلو)
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    dir="ltr"
                    placeholder="مثلاً: 45 یا 0"
                    value={calibrateWeight}
                    onChange={(e) => {
                      setCalibrateWeight(e.target.value);
                      if (calibrateError) setCalibrateError('');
                    }}
                    className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                  />
                  {calibrateError && (
                    <p className="text-[11px] font-bold text-red-600">
                      {calibrateError}
                    </p>
                  )}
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

                {parsedCalibrate === 0 && (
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
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                >
                  ثبت وزن کالیبره
                </button>
              </div>
            </form>
          </div>
        );
      })()}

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
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
              >
                بستن
              </button>
            </div>
          </div>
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
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors whitespace-nowrap"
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
                با انتخاب <strong>«صفر کردن کل موجودی»</strong>، وزن کل انبار تمامی اقلام روی <strong>۰ کیلو</strong> قرار می‌گیرد (بدون تغییر در اولویت فروش) و هشدار عدم موجودی در پنل فروش فعال می‌شود.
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
                  setExpandedItemId(null);
                  setCardPriceDrafts({});
                  onNotify(
                    'موجودی نمونه بازیابی شد',
                    'موجودی اولیه تمامی اقلام انبار بازنشانی شد.',
                    'موجودی اقلام',
                    'info'
                  );
                  setResetWarehouseOpen(false);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold text-[#0f5864] bg-white border border-[#0f5864]/40 hover:bg-[#0f5864] hover:text-white transition-colors whitespace-nowrap"
              >
                بازیابی موجودی نمونه
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResetWarehouseOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onZeroAllWarehouse();
                    setExpandedItemId(null);
                    setCardPriceDrafts({});
                    onNotify(
                      'انبار ریست شد',
                      'موجودی تمامی اقلام انبار روی ۰ کیلو قرار گرفت.',
                      'ریست انبار',
                      'warning'
                    );
                    setResetWarehouseOpen(false);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-colors whitespace-nowrap"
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
