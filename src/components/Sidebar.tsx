import React, { useEffect, useRef, useState } from 'react';
import {
  Boxes,
  ChevronLeft,
  ClipboardList,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  MonitorPlay,
  MoreHorizontal,
  Navigation,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Truck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { Department, NotificationDepartment } from '../types/order';

interface SidebarProps {
  activePage: Department;
  onSelectPage: (page: Department) => void;
  unreadCounts: Record<NotificationDepartment, number>;
  rejectedDriverDocsCount: number;
  rejectedInPersonDocsCount: number;
  onRequestReset: () => void;
}

interface NavItemConfig {
  id: Department;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  badgeKey?: NotificationDepartment;
  isDriver?: boolean;
  isInPerson?: boolean;
}

const ORDER_SUB_ITEMS: NavItemConfig[] = [
  {
    id: 'sales',
    label: 'بخش کارشناس فروش',
    shortLabel: 'فروش',
    icon: FilePlus2,
    badgeKey: 'sales',
  },
  {
    id: 'production',
    label: 'بخش تولید',
    shortLabel: 'تولید',
    icon: Factory,
    badgeKey: 'production',
  },
  {
    id: 'finance',
    label: 'بخش صدور فاکتور',
    shortLabel: 'فاکتور',
    icon: FileSpreadsheet,
    badgeKey: 'finance',
  },
  {
    id: 'shipping',
    label: 'بخش ارسال',
    shortLabel: 'ارسال',
    icon: Truck,
    badgeKey: 'shipping',
  },
  {
    id: 'driver',
    label: 'پنل رانندگان',
    shortLabel: 'راننده',
    icon: Navigation,
    isDriver: true,
  },
];

const STANDALONE_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'in_person_sales',
    label: 'فروش حضوری',
    shortLabel: 'فروش حضوری',
    icon: Store,
    isInPerson: true,
  },
  {
    id: 'management',
    label: 'بخش مدیریت (تایید اعتبار)',
    shortLabel: 'مدیریت',
    icon: ShieldAlert,
    badgeKey: 'management',
  },
  {
    id: 'inventory',
    label: 'موجودی اقلام',
    shortLabel: 'موجودی',
    icon: Boxes,
  },
  {
    id: 'access',
    label: 'سطح دسترسی کاربران',
    shortLabel: 'دسترسی‌ها',
    icon: ShieldCheck,
  },
  {
    id: 'customers',
    label: 'لیست طرف حساب‌ها (مشتریان)',
    shortLabel: 'طرف حساب‌ها',
    icon: Users,
  },
  {
    id: 'product_photos',
    label: 'مدیا آموزشی',
    shortLabel: 'مدیا آموزشی',
    icon: MonitorPlay,
  },
];

const ALL_NAV_ITEMS: NavItemConfig[] = [
  ...ORDER_SUB_ITEMS,
  ...STANDALONE_NAV_ITEMS,
];

const ORDER_PAGE_IDS = new Set<Department>(ORDER_SUB_ITEMS.map((i) => i.id));

const MOBILE_PRIMARY_TABS: Department[] = [
  'sales',
  'production',
  'finance',
  'shipping',
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  unreadCounts,
  rejectedDriverDocsCount,
  rejectedInPersonDocsCount,
  onRequestReset,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [ordersFlyoutOpen, setOrdersFlyoutOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const ordersGroupRef = useRef<HTMLDivElement>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openOrdersFlyout = () => {
    clearCloseTimer();
    setOrdersFlyoutOpen(true);
  };

  const scheduleCloseOrdersFlyout = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOrdersFlyoutOpen(false);
    }, 140);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  useEffect(() => {
    if (!ordersFlyoutOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        ordersGroupRef.current &&
        !ordersGroupRef.current.contains(e.target as Node)
      ) {
        setOrdersFlyoutOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOrdersFlyoutOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [ordersFlyoutOpen]);

  const getBadgeCount = (item: NavItemConfig) => {
    if (item.badgeKey) return unreadCounts[item.badgeKey];
    if (item.isDriver) return rejectedDriverDocsCount;
    if (item.isInPerson) return rejectedInPersonDocsCount;
    return 0;
  };

  const isOrdersSectionActive = ORDER_PAGE_IDS.has(activePage);
  const totalOrdersBadgeCount = ORDER_SUB_ITEMS.reduce(
    (sum, item) => sum + getBadgeCount(item),
    0
  );

  const isMoreActive =
    activePage === 'in_person_sales' ||
    activePage === 'management' ||
    activePage === 'inventory' ||
    activePage === 'driver' ||
    activePage === 'access' ||
    activePage === 'customers' ||
    activePage === 'product_photos';

  const moreBadgeCount =
    unreadCounts.management +
    rejectedDriverDocsCount +
    rejectedInPersonDocsCount;

  return (
    <>
      {/* Desktop Side Rail (hidden on mobile) */}
      <aside className="no-print hidden md:flex relative w-[78px] shrink-0 bg-white border-l border-slate-200 flex-col items-center py-4 z-30 overflow-visible select-none">
        {/* Static User Profile */}
        <div className="flex flex-col items-center text-center px-1 mb-6">
          <div className="w-10 h-10 rounded-full flex items-center justify-center mb-1.5 border bg-[#0f5864]/10 text-[#0f5864] border-[#0f5864]/25">
            <UserCircle2 className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-semibold text-slate-700 leading-tight">
            امیر مرادصالح
          </span>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="منوی بخش‌ها"
          className="flex-1 w-full flex flex-col items-center gap-3 overflow-visible"
        >
          {/* Unified Orders Menu Trigger with Hover Flyout for All Departments */}
          <div
            ref={ordersGroupRef}
            className="relative flex items-center justify-center"
            onMouseEnter={openOrdersFlyout}
            onMouseLeave={scheduleCloseOrdersFlyout}
          >
            <button
              type="button"
              onClick={() => setOrdersFlyoutOpen((prev) => !prev)}
              onFocus={openOrdersFlyout}
              aria-label="سفارشات بخش‌ها"
              aria-haspopup="menu"
              aria-expanded={ordersFlyoutOpen}
              aria-current={isOrdersSectionActive ? 'page' : undefined}
              className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] focus-visible:ring-offset-2 ${
                isOrdersSectionActive
                  ? 'bg-[#0f5864] text-white shadow-sm'
                  : ordersFlyoutOpen
                    ? 'bg-slate-100 text-[#0f5864]'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-[#0f5864]'
              }`}
            >
              <ClipboardList className="w-5 h-5" />
              {totalOrdersBadgeCount > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center border-2 border-white">
                  {totalOrdersBadgeCount}
                </span>
              )}
            </button>

            {/* Hover Flyout Submenu Listing All Order Department Pages */}
            <div
              role="menu"
              aria-label="صفحات سفارشات بخش‌ها"
              onMouseEnter={openOrdersFlyout}
              onMouseLeave={scheduleCloseOrdersFlyout}
              className={`absolute right-full top-0 pr-3 z-50 transition-all duration-150 ease-out ${
                ordersFlyoutOpen
                  ? 'opacity-100 translate-x-0 pointer-events-auto'
                  : 'opacity-0 translate-x-2 pointer-events-none'
              }`}
            >
              <div className="relative w-64 bg-white border border-slate-200 rounded-2xl shadow-[0_14px_34px_-6px_rgba(15,23,42,0.18)] overflow-visible py-2">
                {/* Right-side Pointer Caret aligned with Orders icon */}
                <span
                  aria-hidden="true"
                  className="absolute top-[18px] -right-[6px] w-3 h-3 rotate-45 bg-white border-t border-r border-slate-200"
                />

                <div className="px-3.5 pb-2 mb-1 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    سفارشات بخش‌ها
                  </span>
                  {totalOrdersBadgeCount > 0 && (
                    <span className="tabular-nums text-[11px] font-bold text-red-600">
                      {totalOrdersBadgeCount} مورد جدید
                    </span>
                  )}
                </div>

                <div className="px-1.5 space-y-0.5">
                  {ORDER_SUB_ITEMS.map((subItem) => {
                    const SubIcon = subItem.icon;
                    const isSubActive = activePage === subItem.id;
                    const subBadge = getBadgeCount(subItem);

                    return (
                      <button
                        key={subItem.id}
                        type="button"
                        role="menuitem"
                        aria-current={isSubActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectPage(subItem.id);
                          setOrdersFlyoutOpen(false);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors text-right ${
                          isSubActive
                            ? 'bg-[#0f5864] text-white font-bold shadow-xs'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-[#0f5864] font-semibold'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <SubIcon
                            className={`w-4 h-4 shrink-0 ${
                              isSubActive ? 'text-white' : 'text-slate-500'
                            }`}
                          />
                          <span className="truncate">{subItem.label}</span>
                        </span>

                        <span className="flex items-center gap-1.5 shrink-0">
                          {subBadge > 0 && (
                            <span
                              className={`tabular-nums min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                                isSubActive
                                  ? 'bg-white text-[#0f5864]'
                                  : 'bg-red-600 text-white'
                              }`}
                            >
                              {subBadge}
                            </span>
                          )}
                          <ChevronLeft
                            className={`w-3.5 h-3.5 ${
                              isSubActive ? 'text-white/85' : 'text-slate-300'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="w-8 h-px bg-slate-200 my-0.5" aria-hidden="true" />

          {/* Standalone Pages (Inventory, Access Control, Customers, Training Media) */}
          {STANDALONE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const badgeCount = getBadgeCount(item);

            return (
              <React.Fragment key={item.id}>
                {item.id === 'customers' && (
                  <div
                    className="w-8 h-px bg-slate-200 my-0.5"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelectPage(item.id)}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative w-11 h-11 rounded-xl flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] focus-visible:ring-offset-2 ${
                    isActive
                      ? 'bg-[#0f5864] text-white shadow-sm'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-[#0f5864]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {badgeCount > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center border-2 border-white">
                      {badgeCount}
                    </span>
                  )}

                  {/* Hover Page Name Callout */}
                  <span
                    role="tooltip"
                    className={`pointer-events-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 ease-out absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 z-50 border shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] ${
                      isActive
                        ? 'bg-[#0f5864] text-white border-[#0b434d]'
                        : 'bg-white text-slate-800 border-slate-200'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-1/2 -translate-y-1/2 -right-[5px] w-2.5 h-2.5 rotate-45 border-t border-r ${
                        isActive
                          ? 'bg-[#0f5864] border-[#0b434d]'
                          : 'bg-white border-slate-200'
                      }`}
                    />
                    <span className="relative">{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="relative tabular-nums min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {badgeCount}
                      </span>
                    )}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Reset Demo Data Button */}
        <div className="pt-4 border-t border-slate-100 w-full flex flex-col items-center overflow-visible">
          <button
            type="button"
            onClick={onRequestReset}
            aria-label="بازنشانی داده‌های نمونه"
            className="group relative w-11 h-11 rounded-xl flex items-center justify-center text-red-600 hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <RotateCcw className="w-5 h-5" />
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 ease-out absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-2 rounded-xl text-xs font-bold bg-white text-red-700 border border-red-200 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] z-50"
            >
              <span
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2 -right-[5px] w-2.5 h-2.5 rotate-45 bg-white border-t border-r border-red-200"
              />
              <span className="relative">بازنشانی داده‌های نمونه</span>
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Bottom Navigation Bar (Thumb-Zone Ergonomic) */}
      <nav
        aria-label="ناوبری موبایل"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {MOBILE_PRIMARY_TABS.map((tabId) => {
            const item = ALL_NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const badgeCount = getBadgeCount(item);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors ${
                  isActive
                    ? 'text-[#0f5864] font-bold'
                    : 'text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center w-9 h-7 rounded-lg transition-colors ${
                    isActive ? 'bg-[#0f5864]/12' : ''
                  }`}
                >
                  <Icon className="w-[21px] h-[21px]" />
                  {badgeCount > 0 && (
                    <span className="tabular-nums absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border border-white">
                      {badgeCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] mt-0.5 leading-tight whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {/* More Sheet Trigger */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors ${
              isMoreActive || moreOpen
                ? 'text-[#0f5864] font-bold'
                : 'text-slate-500 hover:text-slate-800 font-medium'
            }`}
          >
            <span
              className={`relative flex items-center justify-center w-9 h-7 rounded-lg transition-colors ${
                isMoreActive || moreOpen ? 'bg-[#0f5864]/12' : ''
              }`}
            >
              <MoreHorizontal className="w-[21px] h-[21px]" />
              {moreBadgeCount > 0 && (
                <span className="tabular-nums absolute -top-1.5 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border border-white">
                  {moreBadgeCount}
                </span>
              )}
            </span>
            <span className="text-[11px] mt-0.5 leading-tight whitespace-nowrap">
              بیشتر
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="منوی بیشتر"
          className="no-print md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1.5px] flex items-end justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="bg-white w-full rounded-t-2xl border-t border-slate-200 shadow-2xl pb-modal-safe overflow-hidden">
            <div className="pt-2.5 pb-1 flex justify-center">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#0f5864]/10 text-[#0f5864] flex items-center justify-center">
                  <UserCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">امیر مرادصالح</div>
                  <div className="text-[11px] text-slate-500">پنل مدیریت سفارشات</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="بستن منو"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('in_person_sales');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'in_person_sales'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Store className="w-5 h-5 shrink-0" />
                  <span>فروش حضوری</span>
                </span>
                {rejectedInPersonDocsCount > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {rejectedInPersonDocsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('management');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'management'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <span>بخش مدیریت (تایید اعتبار)</span>
                </span>
                {unreadCounts.management > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {unreadCounts.management}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('inventory');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'inventory'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Boxes className="w-5 h-5 shrink-0" />
                <span>موجودی اقلام</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('driver');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'driver'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Navigation className="w-5 h-5 shrink-0" />
                  <span>پنل رانندگان</span>
                </span>
                {rejectedDriverDocsCount > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {rejectedDriverDocsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('access');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'access'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>سطح دسترسی و گروه‌های کاربری</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('customers');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'customers'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Users className="w-5 h-5 shrink-0" />
                <span>لیست طرف حساب‌ها (مشتریان)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectPage('product_photos');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'product_photos'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <MonitorPlay className="w-5 h-5 shrink-0" />
                <span>مدیا آموزشی</span>
              </button>

              <div className="my-2 border-t border-slate-100" />

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onRequestReset();
                }}
                className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                <RotateCcw className="w-5 h-5 shrink-0" />
                <span>بازنشانی داده‌های نمونه</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
