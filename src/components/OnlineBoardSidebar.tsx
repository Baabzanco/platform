import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Flag,
  Flame,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  Snowflake,
  User,
  X,
} from 'lucide-react';
import {
  InventoryAnnouncement,
  InventoryHistoryEntry,
  InventoryItem,
} from '../types/inventory';
import { DirectMessage } from '../types/messages';
import { AppUser, UserGroup } from '../types/permissions';
import { toPersianDigits } from '../utils/jalaliCalendar';

interface OnlineBoardSidebarProps {
  items: InventoryItem[];
  announcements: InventoryAnnouncement[];
  onDismissAnnouncement?: (id: string) => void;
  users: AppUser[];
  groups: UserGroup[];
  currentUser: AppUser;
  messages: DirectMessage[];
  onSwitchCurrentUser?: (userId: string) => void;
  onSendDirectMessage: (recipient: AppUser, text: string) => void;
  onMarkThreadRead: (peerUserId: string) => void;
  onOpenCustomerProfileById: (customerId: string) => void;
}

type LeftPanelTab = 'board' | 'messages' | 'announcements' | 'events';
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
  users,
  groups,
  currentUser,
  messages,
  onSwitchCurrentUser,
  onSendDirectMessage,
  onMarkThreadRead,
  onOpenCustomerProfileById,
}) => {
  const [isOpen, setIsOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });
  const [activeTab, setActiveTab] = useState<LeftPanelTab>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [tempFilter, setTempFilter] = useState<BoardTempFilter>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Chat ("پیام‌ها") state
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [isPickingUser, setIsPickingUser] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);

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

  const groupNameById = useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups]
  );

  const userById = useMemo(
    () => new Map(users.map((u) => [u.id, u])),
    [users]
  );

  const unreadMessagesCount = useMemo(
    () =>
      messages.filter(
        (m) =>
          m.recipientId === currentUser.id &&
          m.senderId !== currentUser.id &&
          !m.readByRecipient
      ).length,
    [messages, currentUser.id]
  );

  const chatThreads = useMemo(() => {
    const threadMap = new Map<
      string,
      {
        peerId: string;
        peerName: string;
        peerRole: string;
        peerGroup: string;
        lastMessage: DirectMessage;
        unreadCount: number;
      }
    >();

    for (const msg of messages) {
      const involvesCurrent =
        msg.senderId === currentUser.id || msg.recipientId === currentUser.id;
      if (!involvesCurrent) continue;

      const isSelfNote =
        msg.senderId === currentUser.id && msg.recipientId === currentUser.id;
      const peerId = isSelfNote
        ? currentUser.id
        : msg.senderId === currentUser.id
          ? msg.recipientId
          : msg.senderId;

      const peerUser = userById.get(peerId);
      const fallbackName =
        msg.senderId === currentUser.id ? msg.recipientName : msg.senderName;
      const isUnread =
        msg.recipientId === currentUser.id &&
        msg.senderId !== currentUser.id &&
        !msg.readByRecipient;

      const existing = threadMap.get(peerId);
      if (!existing) {
        threadMap.set(peerId, {
          peerId,
          peerName: peerUser?.fullName ?? fallbackName,
          peerRole: peerUser?.roleTitle ?? 'کاربر سامانه',
          peerGroup: peerUser
            ? groupNameById.get(peerUser.groupId) ?? ''
            : '',
          lastMessage: msg,
          unreadCount: isUnread ? 1 : 0,
        });
      } else {
        if (msg.timestamp >= existing.lastMessage.timestamp) {
          existing.lastMessage = msg;
        }
        if (isUnread) {
          existing.unreadCount += 1;
        }
      }
    }

    return Array.from(threadMap.values()).sort(
      (a, b) => b.lastMessage.timestamp - a.lastMessage.timestamp
    );
  }, [messages, currentUser.id, userById, groupNameById]);

  const selectableTargetUsers = useMemo(() => {
    const q = normalizePersian(userSearchQuery);
    return users.filter((u) => {
      if (u.id === currentUser.id) return false;
      if (!q) return true;
      const gName = groupNameById.get(u.groupId) ?? '';
      return (
        normalizePersian(u.fullName).includes(q) ||
        normalizePersian(u.roleTitle).includes(q) ||
        normalizePersian(gName).includes(q)
      );
    });
  }, [users, currentUser.id, userSearchQuery, groupNameById]);

  const selectedPeer = useMemo(
    () => (selectedPeerId ? userById.get(selectedPeerId) ?? null : null),
    [selectedPeerId, userById]
  );

  const activeThreadMessages = useMemo(() => {
    if (!selectedPeerId) return [];
    return messages
      .filter((m) => {
        if (selectedPeerId === currentUser.id) {
          return (
            m.senderId === currentUser.id && m.recipientId === currentUser.id
          );
        }
        return (
          (m.senderId === currentUser.id && m.recipientId === selectedPeerId) ||
          (m.senderId === selectedPeerId && m.recipientId === currentUser.id)
        );
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [messages, currentUser.id, selectedPeerId]);

  useEffect(() => {
    if (selectedPeerId && selectedPeerId === currentUser.id) {
      setSelectedPeerId(null);
    }
  }, [currentUser.id, selectedPeerId]);

  useEffect(() => {
    if (isOpen && activeTab === 'messages' && selectedPeerId) {
      onMarkThreadRead(selectedPeerId);
    }
  }, [isOpen, activeTab, selectedPeerId, messages.length, onMarkThreadRead]);

  useEffect(() => {
    if (isOpen && activeTab === 'messages' && selectedPeerId && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [isOpen, activeTab, selectedPeerId, activeThreadMessages.length]);

  const handleSelectPeerForChat = (peerId: string) => {
    setSelectedPeerId(peerId);
    setIsPickingUser(false);
    setUserSearchQuery('');
    onMarkThreadRead(peerId);
  };

  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !chatDraft.trim()) return;
    onSendDirectMessage(selectedPeer, chatDraft);
    setChatDraft('');
  };

  const groupedBoardItems = useMemo(() => {
    const q = normalizePersian(searchQuery);
    const groupsMap = new Map<string, InventoryItem[]>();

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
      const existing = groupsMap.get(groupKey);
      if (existing) {
        existing.push(item);
      } else {
        groupsMap.set(groupKey, [item]);
      }
    }

    return Array.from(groupsMap.entries()).map(([groupName, groupItems]) => ({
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
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-bold text-white/90 truncate">
          {activeTab === 'messages'
            ? 'پیام‌ها و گفتگوی داخلی'
            : activeTab === 'announcements'
              ? 'اعلانات انبار'
              : activeTab === 'events'
                ? 'رخدادهای موجودی'
                : 'تخته آنلاین'}
        </span>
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

      {/* Top Navigation Tabs */}
      <div className="px-3 pb-3 grid grid-cols-4 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('board')}
          className={`h-9 px-1.5 rounded-lg text-[11px] transition-colors whitespace-nowrap ${
            activeTab === 'board'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/45 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          تخته آنلاین
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('messages')}
          className={`h-9 px-1.5 rounded-lg text-[11px] transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
            activeTab === 'messages'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/45 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          <span>پیام‌ها</span>
          {unreadMessagesCount > 0 && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                activeTab === 'messages'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {toPersianDigits(unreadMessagesCount)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('announcements')}
          className={`h-9 px-1.5 rounded-lg text-[11px] transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
            activeTab === 'announcements'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/45 text-white hover:bg-white/10 font-semibold'
          }`}
        >
          <span className="truncate">اعلانات</span>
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
          className={`h-9 px-1.5 rounded-lg text-[11px] transition-colors whitespace-nowrap ${
            activeTab === 'events'
              ? 'bg-white text-[#105b6b] font-bold shadow-xs'
              : 'border border-white/45 text-white hover:bg-white/10 font-semibold'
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
          <div className="flex-1 overflow-y-auto scrollbar-on-teal divide-y divide-white/15">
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

      {/* TAB 2: پیام‌ها (چت شخصی کاربران + منشن‌های طرف حساب) */}
      {activeTab === 'messages' && (
        <div className="flex-1 min-h-0 flex flex-col bg-slate-50 text-slate-900 rounded-t-2xl overflow-hidden select-text">
          {/* Active User Bar & New Chat Button */}
          <div className="px-3 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0 flex items-center gap-1.5 flex-1">
              <div className="w-7 h-7 rounded-lg bg-[#105b6b]/10 text-[#105b6b] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              {onSwitchCurrentUser ? (
                <select
                  aria-label="کاربر فعال چت"
                  value={currentUser.id}
                  onChange={(e) => onSwitchCurrentUser(e.target.value)}
                  className="flex-1 min-w-0 h-8 px-2 text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#105b6b]"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.roleTitle})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-bold text-slate-800 truncate">
                  {currentUser.fullName}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPickingUser((prev) => !prev)}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                isPickingUser
                  ? 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                  : 'bg-[#105b6b] text-white hover:bg-[#0b4552]'
              }`}
            >
              {isPickingUser ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>بستن</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>چت جدید</span>
                </>
              )}
            </button>
          </div>

          {/* VIEW 1: Pick Target User for New Chat */}
          {isPickingUser ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-3 bg-white border-b border-slate-200 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="نام یا نقش کاربر مقصد را جستجو کنید..."
                    className="w-full h-9 pr-9 pl-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#105b6b] focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
                {selectableTargetUsers.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    کاربری مطابق جستجوی شما یافت نشد.
                  </div>
                ) : (
                  selectableTargetUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectPeerForChat(u.id)}
                      className="w-full px-3.5 py-3 text-right bg-white hover:bg-sky-50 transition-colors flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {u.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {u.roleTitle}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold shrink-0">
                        {groupNameById.get(u.groupId) ?? 'کاربر'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : selectedPeer ? (
            /* VIEW 2: Active 1-on-1 Chat Thread */
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Thread Header */}
              <div className="px-3 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    aria-label="بازگشت به لیست گفتگوها"
                    className="w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {selectedPeer.fullName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {selectedPeer.roleTitle}
                      {groupNameById.get(selectedPeer.groupId)
                        ? ` · ${groupNameById.get(selectedPeer.groupId)}`
                        : ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Messages Feed */}
              <div
                ref={chatScrollRef}
                className="flex-1 overflow-y-auto p-3 space-y-2.5"
              >
                {activeThreadMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-slate-500 space-y-1.5">
                    <MessageSquare className="w-6 h-6 text-slate-300" />
                    <p>هنوز پیامی با {selectedPeer.fullName} رد و بدل نشده است.</p>
                    <p className="text-[11px] text-slate-400">
                      اولین پیام خود را در کادر پایین بنویسید.
                    </p>
                  </div>
                ) : (
                  activeThreadMessages.map((msg) => {
                    const isMine = msg.senderId === currentUser.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? 'items-start' : 'items-end'
                        }`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-2xs space-y-2 ${
                            isMine
                              ? 'bg-[#105b6b] text-white rounded-tr-xs'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-tl-xs'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>

                          {msg.customerRef && (
                            <div
                              className={`p-2 rounded-lg border text-[11px] space-y-1.5 ${
                                isMine
                                  ? 'bg-white/10 border-white/25 text-white'
                                  : 'bg-sky-50 border-sky-200 text-slate-800'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 font-bold ${
                                    isMine ? 'text-sky-200' : 'text-[#0f5864]'
                                  }`}
                                >
                                  <AtSign className="w-3 h-3 shrink-0" />
                                  منشن در پروفایل طرف حساب
                                </span>
                                {msg.customerRef.accountCode && (
                                  <span className="text-[10px] opacity-80 tabular-nums">
                                    کد {toPersianDigits(msg.customerRef.accountCode)}
                                  </span>
                                )}
                              </div>
                              <div className="font-bold leading-snug">
                                {msg.customerRef.customerName}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenCustomerProfileById(
                                    msg.customerRef!.customerId
                                  )
                                }
                                className={`w-full h-8 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                  isMine
                                    ? 'bg-white text-[#105b6b] hover:bg-sky-50'
                                    : 'bg-[#0f5864] text-white hover:bg-[#0b434d]'
                                }`}
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                <span>مشاهده پروفایل طرف حساب</span>
                              </button>
                            </div>
                          )}

                          <div
                            className={`text-[10px] tabular-nums ${
                              isMine ? 'text-white/75' : 'text-slate-400'
                            }`}
                          >
                            {msg.createdAt}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendChatMessage}
                className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder={`پیام به ${selectedPeer.fullName}...`}
                  className="flex-1 h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#105b6b] focus:bg-white"
                />
                <button
                  type="submit"
                  aria-label="ارسال پیام"
                  className="w-10 h-10 rounded-lg bg-[#105b6b] text-white hover:bg-[#0b4552] flex items-center justify-center transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            /* VIEW 3: Conversations List */
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {chatThreads.length === 0 ? (
                <div className="py-12 px-5 text-center space-y-3">
                  <MessageSquare className="w-8 h-8 mx-auto text-slate-300" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-700">
                      هنوز گفتگویی برای شما ثبت نشده است
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      با دکمه «چت جدید» کاربر مقصد را انتخاب کنید یا در پروفایل طرف حساب با @ منشن شوید.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPickingUser(true)}
                    className="h-9 px-3.5 rounded-lg bg-[#105b6b] text-white hover:bg-[#0b4552] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>شروع چت جدید</span>
                  </button>
                </div>
              ) : (
                chatThreads.map((thread) => (
                  <button
                    key={thread.peerId}
                    type="button"
                    onClick={() => handleSelectPeerForChat(thread.peerId)}
                    className={`w-full px-3.5 py-3 text-right transition-colors flex items-start justify-between gap-2.5 ${
                      thread.unreadCount > 0
                        ? 'bg-sky-50/90 hover:bg-sky-100/70'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {thread.peerName}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                          {thread.lastMessage.createdAt}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {thread.peerRole}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        {thread.lastMessage.customerRef && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#0f5864] text-[10px] font-bold shrink-0">
                            ارجاع طرف حساب
                          </span>
                        )}
                        <span className="truncate">
                          {thread.lastMessage.senderId === currentUser.id
                            ? `شما: ${thread.lastMessage.text}`
                            : thread.lastMessage.text}
                        </span>
                      </div>
                    </div>

                    {thread.unreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-md bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0 mt-0.5">
                        {toPersianDigits(thread.unreadCount)}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: اعلانات انبار */}
      {activeTab === 'announcements' && (
        <div className="flex-1 overflow-y-auto scrollbar-on-teal px-3 pb-4 space-y-2.5">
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

      {/* TAB 4: رخدادها */}
      {activeTab === 'events' && (
        <div className="flex-1 overflow-y-auto scrollbar-on-teal px-3 pb-4 space-y-2">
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
        aria-label="تخته آنلاین موجودی، پیام‌ها و قیمت"
        className={`no-print hidden md:flex flex-col shrink-0 h-full border-r border-[#0b4552] transition-[width] duration-200 overflow-hidden z-30 ${
          isOpen
            ? activeTab === 'messages'
              ? 'w-[390px] lg:w-[440px]'
              : 'w-[355px] lg:w-[395px]'
            : 'w-[48px]'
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
              onClick={() => openOnTab('messages')}
              className="relative w-full py-5 px-1.5 rounded-xl bg-white text-[#105b6b] hover:bg-teal-50 text-xs font-bold shadow-xs transition-colors flex items-center justify-center"
            >
              <span className="[writing-mode:vertical-rl] tracking-tight whitespace-nowrap">
                پیام‌ها
              </span>
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {toPersianDigits(unreadMessagesCount)}
                </span>
              )}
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
                <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {toPersianDigits(announcements.length)}
                </span>
              )}
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Compact Floating Trigger on Left Edge */}
      {!isOpen && (
        <div className="no-print md:hidden fixed left-0 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => openOnTab('board')}
            aria-label="باز کردن تخته آنلاین"
            className="bg-[#105b6b] text-white border border-r-0 border-white/25 rounded-r-xl py-3 px-2 shadow-lg flex flex-col items-center gap-1.5"
          >
            <PanelLeftOpen className="w-4 h-4 shrink-0" />
            <span className="[writing-mode:vertical-rl] text-[11px] font-bold whitespace-nowrap">
              تخته آنلاین
            </span>
          </button>

          <button
            type="button"
            onClick={() => openOnTab('messages')}
            aria-label="باز کردن پیام‌ها"
            className="relative bg-white text-[#105b6b] border border-r-0 border-[#105b6b]/30 rounded-r-xl py-3 px-2 shadow-lg flex flex-col items-center gap-1"
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="[writing-mode:vertical-rl] text-[11px] font-bold whitespace-nowrap">
              پیام‌ها
            </span>
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {toPersianDigits(unreadMessagesCount)}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Mobile Slide-Over Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تخته آنلاین و پیام‌ها"
          className="no-print md:hidden fixed inset-0 z-40 bg-slate-900/55 flex justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="w-[90vw] max-w-[390px] h-full shadow-2xl overflow-hidden">
            {renderExpandedContent()}
          </div>
        </div>
      )}
    </>
  );
};
