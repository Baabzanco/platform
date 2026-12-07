import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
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
  SalesPriorityLevel,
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
    note?: string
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

  // Expanded Product Card + Inline New Price Editor
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [priceEditorItemId, setPriceEditorItemId] = useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');
  const [inlinePriceError, setInlinePriceError] = useState('');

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
  const [editGroup, setEditGroup] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editError, setEditError] = useState('');

  // Sales Priority Modal Form State
  const [priorityLevel, setPriorityLevel] = useState<SalesPriorityLevel>(1);
  const [priorityWeight, setPriorityWeight] = useState('');
  const [priorityNote, setPriorityNote] = useState('');
  const [priorityError, setPriorityError] = useState('');

  // Emergency Sale Modal Form State
  const [emergencyWeight, setEmergencyWeight] = useState('');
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
    setExpandedItemId((prev) => {
      const next = prev === itemId ? null : itemId;
      if (next !== priceEditorItemId) {
        setPriceEditorItemId(null);
        setInlinePriceError('');
      }
      return next;
    });
  };

  const openInlinePriceEditor = (item: InventoryItem) => {
    if (priceEditorItemId === item.id) {
      setPriceEditorItemId(null);
      setInlinePriceError('');
      return;
    }
    setPriceEditorItemId(item.id);
    setInlinePriceValue(String(item.price));
    setInlinePriceError('');
  };

  const handleSaveInlinePrice = (e: React.FormEvent, item: InventoryItem) => {
    e.preventDefault();
    const parsedPrice = parseFlexibleNumber(inlinePriceValue);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setInlinePriceError('لطفاً یک عدد معتبر برای قیمت جدید وارد کنید.');
      return;
    }
    if (Math.round(parsedPrice) === item.price) {
      setInlinePriceError('قیمت جدید با قیمت فعلی برابر است.');
      return;
    }
    onUpdateItemInline(item.id, { price: parsedPrice });
    setPriceEditorItemId(null);
    setInlinePriceError('');
    onNotify(
      'قیمت جدید ثبت شد',
      `قیمت «${item.name}» به ${formatInt(parsedPrice)} ریال به‌روزرسانی شد.`,
      'موجودی اقلام',
      'success'
    );
  };

  const openEditModal = (item: InventoryItem) => {
    setEditItemId(item.id);
    setEditName(item.name);
    setEditGroup(item.group);
    setEditPrice(String(item.price));
    setEditError('');
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEditItem) return;
    if (!editName.trim()) {
      setEditError('نام محصول نمی‌تواند خالی باشد.');
      return;
    }
    if (!editGroup.trim()) {
      setEditError('گروه محصول نمی‌تواند خالی باشد.');
      return;
    }
    const parsedPrice = parseFlexibleNumber(editPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setEditError('لطفاً قیمت معتبر (صفر یا بزرگ‌تر) وارد کنید.');
      return;
    }
    const hasChanged =
      editName.trim() !== activeEditItem.name ||
      editGroup.trim() !== activeEditItem.group ||
      Math.round(parsedPrice) !== activeEditItem.price;

    if (!hasChanged) {
      setEditItemId(null);
      return;
    }

    onUpdateItemInline(activeEditItem.id, {
      name: editName.trim(),
      group: editGroup.trim(),
      price: parsedPrice,
    });
    onNotify(
      'مشخصات کالا ویرایش شد',
      `تغییرات «${editName.trim()}» با موفقیت ذخیره شد.`,
      'موجودی اقلام',
      'success'
    );
    setEditItemId(null);
  };

  const openPriorityModal = (item: InventoryItem) => {
    setPriorityItemId(item.id);
    setPriorityLevel(item.salesPriorityLevel ?? 1);
    setPriorityWeight(item.salesPriority > 0 ? String(item.salesPriority) : '');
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
    setPriorityError('');
    onUpdateSalesPriority(
      activePriorityItem.id,
      priorityLevel,
      parsedWeight,
      priorityNote
    );
    onNotify(
      'اولویت فروش ثبت شد',
      `کالای «${activePriorityItem.name}» در اولویت ${toPersianDigits(priorityLevel)} با وزن مستقل ${formatKg(parsedWeight)} ثبت شد.`,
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
    });
    onNotify(
      'فروش اورژانسی ثبت شد',
      `فروش اورژانسی «${activeEmergencyItem.name}» برای ${formatKg(parsedWeight)} فعال شد.`,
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

  const handleToggleFrozenClick = (item: InventoryItem) => {
    if (item.isFrozenVariant) return;
    const nextFrozen = !item.hasFrozen;
    const frozenSibling = items.find(
      (other) => other.parentItemId === item.id || other.id === `${item.id}-frozen`
    );

    if (!nextFrozen && frozenSibling && frozenSibling.totalWeight > 0) {
      onNotify(
        'امکان غیرفعال‌سازی وجود ندارد',
        `محصول «${frozenSibling.name}» در حال حاضر ${formatKg(frozenSibling.totalWeight)} موجودی دارد. ابتدا موجودی آن را صفر یا کالیبره کنید.`,
        'موجودی منجمد',
        'warning'
      );
      return;
    }

    onToggleFrozen(item.id, nextFrozen);
    onNotify(
      nextFrozen ? `محصول «${item.name} منجمد» ایجاد شد` : 'محصول منجمد حذف شد',
      nextFrozen
        ? `کالای جدید «${item.name} منجمد» در تب «منجمد» اضافه شد. محصول اصلی در تب «تازه» باقی می‌ماند و می‌توانید وزن آن را تبدیل به منجمد کنید.`
        : `وضعیت منجمد «${item.name}» غیرفعال شد و کارت بدون موجودی آن از تب منجمد حذف گردید.`,
      'موجودی اقلام',
      nextFrozen ? 'success' : 'info'
    );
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
              const isPriceEditorOpen = priceEditorItemId === item.id;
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
                    isExpanded
                      ? 'bg-slate-50/70 border-[#0f5864]/55'
                      : hasEmergencySale
                        ? 'bg-white border-rose-300/90 hover:border-rose-400'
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
                        {hasEmergencySale && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-bold text-rose-700 inline-flex items-center gap-1">
                              <Flame className="w-3 h-3 shrink-0" />
                              فروش اورژانسی
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="text-[15px] font-bold text-slate-900 leading-snug">
                        {item.name}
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

                  {/* Card Core Metrics: Row 1 (Price | Current Weight) */}
                  <div className="mt-3.5 pt-3 border-t border-slate-200/80 grid grid-cols-2 gap-3 items-center">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">قیمت (ریال)</div>
                      <div className="text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums mt-0.5 truncate">
                        {formatInt(item.price)}
                      </div>
                    </div>

                    <div className="min-w-0 border-r border-slate-200/80 pr-3">
                      <div className="text-[11px] text-slate-500">
                        {isFrozenItem ? 'وزن منجمد انبار' : 'وزن کل انبار'}
                      </div>
                      <div
                        className={`text-xs sm:text-[13px] font-bold tabular-nums mt-0.5 truncate ${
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
                      title="کلیک برای تعیین سطح اولویت فروش و وزن مستقل آن"
                      className={`text-right rounded-lg border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] ${
                        priorityInfo
                          ? 'bg-amber-50/60 border-amber-200/90 hover:border-amber-300'
                          : 'bg-slate-50/70 border-slate-200/80 hover:border-[#0f5864]/45 hover:bg-[#0f5864]/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                        <span className="truncate font-semibold">اولویت فروش</span>
                        <Flag
                          className={`w-3.5 h-3.5 shrink-0 ${
                            priorityInfo ? priorityInfo.textClass : 'text-slate-400'
                          }`}
                        />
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
                          ? 'bg-rose-50/80 border-rose-200 hover:border-rose-300'
                          : 'bg-slate-50/70 border-slate-200/80 hover:border-rose-300 hover:bg-rose-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                        <span className="truncate font-semibold">فروش اورژانسی</span>
                        <Flame
                          className={`w-3.5 h-3.5 shrink-0 ${
                            hasEmergencySale ? 'text-rose-600' : 'text-slate-400'
                          }`}
                        />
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

                  {/* Quick Convert-to-Frozen Action Bar on Fresh Products with Frozen Enabled */}
                  {!isFrozenItem && item.hasFrozen && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openFreezeTransferModal(item);
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-sky-200 bg-sky-50/80 hover:bg-sky-600 text-sky-800 hover:text-white hover:border-sky-600 text-xs font-bold inline-flex items-center justify-between gap-2 transition-colors whitespace-nowrap"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                          <span>تبدیل به منجمد</span>
                        </span>
                        <span className="text-[11px] opacity-85 tabular-nums">
                          {frozenSibling
                            ? `منجمد: ${formatKg(frozenSibling.totalWeight)}`
                            : 'ثبت وزن'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Expanded Actions Tray (Revealed on Card Click) */}
                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3.5 pt-3.5 border-t border-slate-200 space-y-3"
                    >
                      {/* 6 Primary Product Action Buttons */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#0f5864] hover:text-[#0f5864] text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>ویرایش</span>
                        </button>

                        {isFrozenItem ? (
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
                            className="h-10 px-2.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white hover:border-sky-600 disabled:opacity-50 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                            <span>تبدیل از تازه</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={Boolean(item.hasFrozen)}
                            onClick={() => handleToggleFrozenClick(item)}
                            className={`h-10 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              item.hasFrozen
                                ? 'bg-sky-600 text-white border-sky-600 hover:bg-sky-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400 hover:text-sky-700'
                            }`}
                          >
                            <Snowflake className="w-3.5 h-3.5 shrink-0" />
                            <span>{item.hasFrozen ? 'منجمد دارد' : 'منجمد'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openInlinePriceEditor(item)}
                          className={`h-10 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                            isPriceEditorOpen
                              ? 'bg-[#0f5864] text-white border-[#0f5864]'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#0f5864] hover:text-[#0f5864]'
                          }`}
                        >
                          <Banknote className="w-3.5 h-3.5 shrink-0" />
                          <span>قیمت جدید</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openCalibrateModal(item)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-sky-500 hover:text-sky-700 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          <span>کالیبره</span>
                        </button>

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
                          onClick={() => setHistoryItemId(item.id)}
                          className="h-10 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-400 hover:text-slate-900 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <History className="w-3.5 h-3.5 shrink-0" />
                          <span>تاریخچه</span>
                        </button>
                      </div>

                      {/* Inline Quick New Price Form (Opens when clicking "قیمت جدید") */}
                      {isPriceEditorOpen && (
                        <form
                          noValidate
                          onSubmit={(e) => handleSaveInlinePrice(e, item)}
                          className="pt-2.5 border-t border-slate-200/80 space-y-2"
                        >
                          <label className="block text-[11px] font-bold text-slate-700">
                            قیمت جدید (ریال)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              autoFocus
                              dir="ltr"
                              value={inlinePriceValue}
                              onChange={(e) => {
                                setInlinePriceValue(e.target.value);
                                if (inlinePriceError) setInlinePriceError('');
                              }}
                              placeholder={String(item.price)}
                              aria-label={`قیمت جدید ${item.name}`}
                              className="flex-1 min-w-0 h-10 px-3 text-left text-xs font-bold tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                            />
                            <button
                              type="submit"
                              className="h-10 px-3.5 rounded-lg bg-[#0f5864] hover:bg-[#0b434d] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>ثبت</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPriceEditorItemId(null);
                                setInlinePriceError('');
                              }}
                              aria-label="بستن ویرایش قیمت"
                              className="h-10 w-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 inline-flex items-center justify-center shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          {inlinePriceError && (
                            <p className="text-[11px] font-bold text-red-600">
                              {inlinePriceError}
                            </p>
                          )}
                        </form>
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
      {activePriorityItem && (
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
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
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

            <div className="p-5 space-y-4 text-xs">
              {/* Info strip reminding weight independence */}
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-slate-600">وزن فعلی انبار (مستقل):</span>
                  <strong className="text-slate-900">
                    {formatKg(activePriorityItem.totalWeight)}
                  </strong>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  وزن اولویت فروش کاملاً جدا از موجودی فعلی انبار است و هیچ تغییری در وزن کل ایجاد نمی‌کند.
                </p>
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

              {/* Independent Sales Priority Weight Input */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  وزن اولویت فروش (کیلوگرم — جدا از وزن فعلی)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  dir="ltr"
                  placeholder="مثلاً: 30 یا 15.5"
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
                  {[10, 20, 30, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setPriorityWeight(String(preset));
                        setPriorityError('');
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-600 hover:text-white transition-colors tabular-nums"
                    >
                      {toPersianDigits(preset)} کیلو
                    </button>
                  ))}
                </div>
              </div>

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

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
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
      )}

      {/* ==================== MODAL: فروش اورژانسی ==================== */}
      {activeEmergencyItem && (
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
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2">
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

            <div className="p-5 space-y-4 text-xs">
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">موجودی فعلی انبار:</span>
                  <strong className="text-slate-900">
                    {formatKg(activeEmergencyItem.totalWeight)}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">قیمت پایه فعلی:</span>
                  <strong className="text-slate-900">
                    {formatInt(activeEmergencyItem.price)} ریال
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  وزن فروش اورژانسی (کیلوگرم)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  dir="ltr"
                  placeholder="مثلاً: 20 یا 12.5"
                  value={emergencyWeight}
                  onChange={(e) => {
                    setEmergencyWeight(e.target.value);
                    if (emergencyError) setEmergencyError('');
                  }}
                  className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-rose-600"
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {[5, 10, 20, 30, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setEmergencyWeight(String(preset));
                        setEmergencyError('');
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white transition-colors tabular-nums"
                    >
                      {toPersianDigits(preset)} کیلو
                    </button>
                  ))}
                </div>
              </div>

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

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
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
      )}

      {/* ==================== MODAL: ویرایش مشخصات کالا ==================== */}
      {activeEditItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ویرایش ${activeEditItem.name}`}
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1.5px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditItemId(null);
          }}
        >
          <form
            noValidate
            onSubmit={handleConfirmEdit}
            className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Pencil className="w-4 h-4 text-[#0f5864] shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 truncate">
                  ویرایش کالا — {activeEditItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditItemId(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  نام محصول
                </label>
                <input
                  type="text"
                  autoFocus
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  گروه محصول
                </label>
                <input
                  type="text"
                  value={editGroup}
                  onChange={(e) => {
                    setEditGroup(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  قیمت پایه (ریال)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={editPrice}
                  onChange={(e) => {
                    setEditPrice(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full h-10 px-3 text-sm font-bold tabular-nums text-left bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              {editError && (
                <p className="text-[11px] font-bold text-red-600">{editError}</p>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditItemId(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] transition-colors whitespace-nowrap"
              >
                ذخیره تغییرات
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
                  setPriceEditorItemId(null);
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
                    setPriceEditorItemId(null);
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
