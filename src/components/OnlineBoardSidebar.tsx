import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Snowflake,
  X,
} from 'lucide-react';
import {
  InventoryAnnouncement,
  InventoryHistoryEntry,
  InventoryItem,
} from '../types/inventory';
import { toPersianDigits } from '../utils/jalaliCalendar';

interface OnlineBoardSidebarProps {
  items: InventoryItem[];
  announcements: InventoryAnnouncement[];
  onDismissAnnouncement?: (id: string) => void;
}

type LeftPanelTab = 'board' | 'announcements' | 'events';
type BoardTempFilter = 'all' | 'fresh' | 'frozen';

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

function getEventTypeLabel(type: InventoryHistoryEntry['type']): string {
  switch (type) {
    case 'charge':
      return 'شارژ موجودی';
    case 'calibrate':
      return 'کالیبره وزن';
    case 'priority':
      return 'اولویت فروش';
    case 'emergency_sale':
      return 'فروش اورژانسی';
    case 'freeze_transfer':
      return 'تبدیل به منجمد';
    case 'restriction':
      return 'محدودیت فروش';
    case 'reset':
      return 'ریست انبار';
    case 'edit':
    default:
      return 'ویرایش کالا';
  }
}

export const OnlineBoardSidebar: React.FC<OnlineBoardSidebarProps> = ({
  items,
  announcements,
  onDismissAnnouncement,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<LeftPanelTab>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [tempFilter, setTempFilter] = useState<BoardTempFilter>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const openOnTab = (tab: LeftPanelTab) => {
    setActiveTab(tab);
    setIsOpen(true);
  };

  const toggleGroup = (groupName: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  const groupedBoardItems = useMemo(() => {
    const q = normalizePersian(searchQuery);
    const groups = new Map<string, InventoryItem[]>();

    for (const item of items) {
      const frozen = isFrozenProduct(item);
      if (tempFilter === 'fresh' && frozen) continue;
      if (tempFilter === 'frozen' && !frozen) continue;

      if (q) {
        const matches =
          normalizePersian(item.name).includes(q) ||
          normalizePersian(item.group).includes(q) ||
          item.categories.some((c) => normalizePersian(c).includes(q));
        if (!matches) continue;
      }

      const groupKey = item.group.trim() || 'سایر اقلام';
      const existing = groups.get(groupKey);
      if (existing) {
        existing.push(item);
      } else {
        groups.set(groupKey, [item]);
      }
    }

    return Array.from(groups.entries()).map(([groupName, groupItems]) => ({
      groupName,
      isFrozenGroup:
        normalizePersian(groupName).includes('منجمد') ||
        groupItems.every((i) => isFrozenProduct(i)),
      items: groupItems,
    }));
  }, [items, searchQuery, tempFilter]);

  const recentEvents = useMemo(() => {
    const all: Array<{
      id: string;
      itemName: string;
      entry: InventoryHistoryEntry;
    }> = [];
    for (const item of items) {
      for (const entry of item.history) {
        all.push({
          id: `${item.id}-${entry.id}`,
          itemName: item.name,
          entry,
        });
      }
    }
    return all
      .sort((a, b) => b.entry.timestamp.localeCompare(a.entry.timestamp))
      .slice(0, 35);
  }, [items]);

  const frozenCount = useMemo(
    () => items.filter((item) => isFrozenProduct(item)).length,
    [items]
  );

  const renderExpandedContent = () => (
    <div className="flex flex-col h-full bg-[#105b6b] text-white select-none">
      {/* Top Collapse Button Row */}
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-end shrink-0">
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="بستن تخته آنلاین"
          title="بستن پنل"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/15 transition-colors"
        >
          <PanelLeftClose className="w-5 h-5" />
        </button>
      </div>

      {/* Top 3 Navigation Tabs */}
      <div className="px-3 pb-3 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('board')}
          className={`flex-1 h-10 px-2.5 rounded-lg text-xs transition-colors whitespace-nowrap ${
            activeTab === 'board'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/50 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          تخته آنلاین
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('announcements')}
          className={`flex-1 h-10 px-2.5 rounded-lg text-xs transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
            activeTab === 'announcements'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/50 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          <span>پیام‌ها و اعلانات</span>
          {announcements.length > 0 && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                activeTab === 'announcements'
                  ? 'bg-[#105b6b] text-white'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              {toPersianDigits(announcements.length)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`h-10 px-3 rounded-lg text-xs transition-colors whitespace-nowrap ${
            activeTab === 'events'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/50 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          رخدادها
        </button>
      </div>

      {/* TAB 1: تخته آنلاین */}
      {activeTab === 'board' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Search Input & Fresh/Frozen Quick Toggle */}
          <div className="px-3 pb-2.5 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="عنوان محصول را وارد کنید"
                aria-label="جستجوی محصول در تخته آنلاین"
                className="w-full h-10 pr-9 pl-8 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-white/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="پاک کردن جستجو"
                  className="w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 absolute left-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0b4754]">
              {(
                [
                  { id: 'all', label: `همه (${toPersianDigits(items.length)})` },
                  {
                    id: 'fresh',
                    label: `تازه (${toPersianDigits(items.length - frozenCount)})`,
                  },
                  {
                    id: 'frozen',
                    label: `منجمد (${toPersianDigits(frozenCount)})`,
                  },
                ] as Array<{ id: BoardTempFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTempFilter(opt.id)}
                  className={`h-7 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap tabular-nums ${
                    tempFilter === opt.id
                      ? 'bg-white text-[#105b6b]'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Product Groups Board */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/15">
            {groupedBoardItems.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-white/75">
                هیچ محصولی مطابق فیلتر انتخاب‌شده یافت نشد.
              </div>
            ) : (
              groupedBoardItems.map(({ groupName, isFrozenGroup, items: groupItems }) => {
                const isCollapsed = Boolean(collapsedGroups[groupName]);
                return (
                  <div key={groupName}>
                    {/* Group Accordion Header */}
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupName)}
                      aria-expanded={!isCollapsed}
                      className="w-full px-3.5 py-2.5 bg-[#166e81] hover:bg-[#1a7a8f] flex items-center justify-between gap-2 text-right transition-colors"
                    >
                      <span className="text-[13px] font-bold text-white inline-flex items-center gap-1.5 truncate">
                        {isFrozenGroup && (
                          <Snowflake className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                        )}
                        <span className="truncate">{groupName}</span>
                        <span className="text-[11px] font-normal text-white/70 tabular-nums">
                          ({toPersianDigits(groupItems.length)})
                        </span>
                      </span>
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4 text-white/80 shrink-0" />
                      ) : (
                        <ChevronUp className="w-4 h-4 text-white/80 shrink-0" />
                      )}
                    </button>

                    {!isCollapsed && (
                      <div>
                        {/* Column Header Strip */}
                        <div className="grid grid-cols-[1fr_64px_56px_74px] gap-1 px-3 py-2 bg-[#1c859c] text-[11px] font-bold text-white/95 items-center">
                          <span className="text-right">محصول</span>
                          <span className="text-center">موجودی</span>
                          <span className="text-center leading-tight">
                            الویت فروش
                          </span>
                          <span className="text-left">قیمت</span>
                        </div>

                        {/* Product Rows */}
                        <div className="divide-y divide-white/15">
                          {groupItems.map((item) => {
                            const isZero = item.totalWeight <= 0;
                            const hasEmergency = Boolean(item.emergencySale?.active);
                            const hasPriority = Boolean(item.salesPriorityLevel);
                            return (
                              <div
                                key={item.id}
                                className={`grid grid-cols-[1fr_64px_56px_74px] gap-1 px-3 py-2.5 transition-colors items-center text-[11px] ${
                                  hasEmergency
                                    ? 'bg-rose-900/50 hover:bg-rose-900/65 border-r-4 border-r-rose-400'
                                    : hasPriority
                                      ? 'bg-amber-900/35 hover:bg-amber-900/50 border-r-4 border-r-amber-400'
                                      : 'bg-[#126273] hover:bg-[#167387]'
                                }`}
                              >
                                {/* Product Name */}
                                <div className="min-w-0 pr-0.5">
                                  <div className="font-bold text-white leading-snug break-words flex items-start gap-1">
                                    {hasEmergency && (
                                      <Flame className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                                    )}
                                    {hasPriority && (
                                      <Flag className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                                    )}
                                    <span>{item.name}</span>
                                  </div>
                                  {hasEmergency && item.emergencySale && (
                                    <div className="mt-0.5 text-[10px] font-bold text-rose-200 inline-flex items-center gap-1 tabular-nums">
                                      <Flame className="w-3 h-3 shrink-0" />
                                      <span>
                                        اورژانسی · {formatKg(item.emergencySale.weightKg)}
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {/* موجودی */}
                                <div
                                  className={`text-center font-bold tabular-nums leading-tight ${
                                    isZero ? 'text-rose-200' : 'text-white'
                                  }`}
                                >
                                  {formatKg(item.totalWeight)}
                                </div>

                                {/* الویت فروش */}
                                <div className="text-center tabular-nums leading-tight">
                                  {item.salesPriorityLevel ? (
                                    <div className="text-amber-200 font-bold">
                                      <div>
                                        اولویت {toPersianDigits(item.salesPriorityLevel)}
                                      </div>
                                      {item.salesPriority > 0 && (
                                        <div className="text-[10px] text-white/85 font-semibold">
                                          {formatKg(item.salesPriority)}
                                        </div>
                                      )}
                                    </div>
                                  ) : item.salesPriority > 0 ? (
                                    <span className="text-white/90 font-semibold">
                                      {formatKg(item.salesPriority)}
                                    </span>
                                  ) : (
                                    <span className="text-white/55">-</span>
                                  )}
                                </div>

                                {/* قیمت */}
                                <div className="text-left font-bold tabular-nums text-white">
                                  {formatInt(item.price)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: پیام‌ها و اعلانات */}
      {activeTab === 'announcements' && (
        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-2.5">
          {announcements.length === 0 ? (
            <div className="py-14 px-4 text-center text-xs text-white/75 space-y-2">
              <Bell className="w-6 h-6 mx-auto text-white/50" />
              <p>در حال حاضر پیام یا اعلان فعالی ثبت نشده است.</p>
            </div>
          ) : (
            announcements.map((ann) => (
              <div
                key={ann.id}
                className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                  ann.severity === 'danger'
                    ? 'bg-rose-950/60 border-rose-300/40 text-white'
                    : ann.severity === 'warning'
                      ? 'bg-amber-950/45 border-amber-300/40 text-white'
                      : 'bg-white/10 border-white/20 text-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <strong className="leading-snug">{ann.title}</strong>
                  {onDismissAnnouncement && (
                    <button
                      type="button"
                      onClick={() => onDismissAnnouncement(ann.id)}
                      aria-label="بستن اعلان"
                      className="p-1 rounded hover:bg-white/15 text-white/80 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-white/85 leading-relaxed">{ann.message}</p>
                <div className="text-[10px] text-white/65 tabular-nums flex items-center justify-between pt-1 border-t border-white/15">
                  <span>{ann.createdBy}</span>
                  <span>{ann.createdAt}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: رخدادها */}
      {activeTab === 'events' && (
        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-2">
          {recentEvents.length === 0 ? (
            <div className="py-14 px-4 text-center text-xs text-white/75">
              هنوز رخدادی در انبار ثبت نشده است.
            </div>
          ) : (
            recentEvents.map(({ id, itemName, entry }) => (
              <div
                key={id}
                className="p-2.5 rounded-xl bg-white/10 border border-white/15 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white truncate">{itemName}</span>
                  <span className="text-[10px] font-bold text-sky-200 shrink-0">
                    {getEventTypeLabel(entry.type)}
                  </span>
                </div>
                <p className="text-[11px] text-white/85 leading-relaxed">
                  {entry.note}
                </p>
                <div className="text-[10px] text-white/65 flex items-center justify-between tabular-nums">
                  <span>{entry.actor}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {entry.timestamp}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Left-Side Docked Sidebar (Collapsed Rail / Expanded Panel) */}
      <aside
        aria-label="تخته آنلاین موجودی و قیمت"
        className={`no-print hidden md:flex flex-col shrink-0 h-full border-r border-[#0b4552] transition-[width] duration-200 overflow-hidden z-30 ${
          isOpen ? 'w-[355px] lg:w-[385px]' : 'w-[48px]'
        }`}
      >
        {isOpen ? (
          renderExpandedContent()
        ) : (
          <div className="flex flex-col items-center h-full bg-[#105b6b] text-white py-3 px-1.5 gap-3 select-none">
            <button
              type="button"
              onClick={() => openOnTab('board')}
              aria-label="باز کردن تخته آنلاین"
              title="باز کردن تخته آنلاین"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/15 transition-colors shrink-0"
            >
              <PanelLeftOpen className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => openOnTab('board')}
              className="w-full py-5 px-1.5 rounded-xl bg-white text-[#105b6b] hover:bg-teal-50 text-xs font-bold shadow-xs transition-colors flex items-center justify-center"
            >
              <span className="[writing-mode:vertical-rl] tracking-tight whitespace-nowrap">
                تخته آنلاین
              </span>
            </button>

            <button
              type="button"
              onClick={() => openOnTab('announcements')}
              className="relative w-full py-5 px-1.5 rounded-xl bg-white text-[#105b6b] hover:bg-teal-50 text-xs font-bold shadow-xs transition-colors flex items-center justify-center"
            >
              <span className="[writing-mode:vertical-rl] tracking-tight whitespace-nowrap">
                پیام‌ها و اعلانات
              </span>
              {announcements.length > 0 && (
                <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {toPersianDigits(announcements.length)}
                </span>
              )}
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Compact Floating Trigger on Left Edge */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => openOnTab('board')}
          aria-label="باز کردن تخته آنلاین"
          className="no-print md:hidden fixed left-0 top-1/2 -translate-y-1/2 z-30 bg-[#105b6b] text-white border border-r-0 border-white/25 rounded-r-xl py-3.5 px-2 shadow-lg flex flex-col items-center gap-1.5"
        >
          <PanelLeftOpen className="w-4 h-4 shrink-0" />
          <span className="[writing-mode:vertical-rl] text-[11px] font-bold whitespace-nowrap">
            تخته آنلاین
          </span>
        </button>
      )}

      {/* Mobile Slide-Over Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تخته آنلاین"
          className="no-print md:hidden fixed inset-0 z-40 bg-slate-900/55 flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-[88vw] max-w-[360px] h-full shadow-2xl overflow-hidden">
            {renderExpandedContent()}
          </div>
        </div>
      )}
    </>
  );
};
