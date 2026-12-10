import React, { useState } from 'react';
import {
  Boxes,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  MonitorPlay,
  MoreHorizontal,
  Navigation,
  PackagePlus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Truck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { Department } from '../types/order';

interface SidebarProps {
  activePage: Department;
  onSelectPage: (page: Department) => void;
  pendingCounts: Partial<Record<Department, number>>;
  onRequestReset: () => void;
}

interface NavItemConfig {
  id: Department;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

interface NavCategoryGroup {
  id: string;
  title: string;
  items: NavItemConfig[];
}

const NAV_CATEGORIES: NavCategoryGroup[] = [
  {
    id: 'sales_customers',
    title: 'فروش و مشتریان',
    items: [
      {
        id: 'sales',
        label: 'بخش کارشناس فروش',
        shortLabel: 'فروش',
        icon: FilePlus2,
      },
      {
        id: 'customers',
        label: 'لیست طرف حساب‌ها (مشتریان)',
        shortLabel: 'طرف حساب‌ها',
        icon: Users,
      },
    ],
  },
  {
    id: 'in_person',
    title: 'فروش حضوری',
    items: [
      {
        id: 'in_person_sales',
        label: 'فروش حضوری',
        shortLabel: 'فروش حضوری',
        icon: Store,
      },
    ],
  },
  {
    id: 'production_inventory_management',
    title: 'تولید، مدیریت و اقلام',
    items: [
      {
        id: 'production',
        label: 'بخش تولید',
        shortLabel: 'تولید',
        icon: Factory,
      },
      {
        id: 'inventory',
        label: 'موجودی اقلام',
        shortLabel: 'موجودی',
        icon: Boxes,
      },
      {
        id: 'supply_management',
        label: 'مدیریت تامین',
        shortLabel: 'تامین',
        icon: PackagePlus,
      },
      {
        id: 'management',
        label: 'بخش مدیریت (تایید اعتبار)',
        shortLabel: 'مدیریت',
        icon: ShieldAlert,
      },
    ],
  },
  {
    id: 'finance',
    title: 'صدور فاکتور',
    items: [
      {
        id: 'finance',
        label: 'بخش صدور فاکتور',
        shortLabel: 'فاکتور',
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    id: 'shipping',
    title: 'ارسال',
    items: [
      {
        id: 'shipping',
        label: 'بخش ارسال',
        shortLabel: 'ارسال',
        icon: Truck,
      },
    ],
  },
  {
    id: 'driver',
    title: 'رانندگان',
    items: [
      {
        id: 'driver',
        label: 'پنل رانندگان',
        shortLabel: 'راننده',
        icon: Navigation,
      },
    ],
  },
  {
    id: 'access_media',
    title: 'دسترسی و مدیا',
    items: [
      {
        id: 'access',
        label: 'سطح دسترسی کاربران',
        shortLabel: 'دسترسی‌ها',
        icon: ShieldCheck,
      },
      {
        id: 'product_photos',
        label: 'مدیا آموزشی',
        shortLabel: 'مدیا آموزشی',
        icon: MonitorPlay,
      },
    ],
  },
];

const ALL_NAV_ITEMS: NavItemConfig[] = NAV_CATEGORIES.flatMap(
  (group) => group.items
);

const MOBILE_PRIMARY_TABS: Department[] = [
  'sales',
  'production',
  'finance',
  'shipping',
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  pendingCounts,
  onRequestReset,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const getBadgeCount = (id: Department) => pendingCounts[id] ?? 0;

  const isMoreActive =
    activePage === 'in_person_sales' ||
    activePage === 'management' ||
    activePage === 'inventory' ||
    activePage === 'supply_management' ||
    activePage === 'driver' ||
    activePage === 'access' ||
    activePage === 'customers' ||
    activePage === 'product_photos';

  const moreBadgeCount =
    getBadgeCount('management') +
    getBadgeCount('driver') +
    getBadgeCount('in_person_sales');

  return (
    <>
      {/* Desktop Side Rail (hidden on mobile) */}
      <aside className="no-print hidden md:flex relative w-[72px] shrink-0 bg-white border-l border-slate-200 flex-col items-center py-2.5 z-30 overflow-visible select-none">
        {/* Static User Profile */}
        <div className="flex flex-col items-center text-center px-1 mb-2.5 shrink-0">
          <div className="w-8 h-8 rounded-full flex items-center justify-center mb-1 border bg-[#0f5864]/10 text-[#0f5864] border-[#0f5864]/25">
            <UserCircle2 className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-semibold text-slate-700 leading-tight">
            امیر مرادصالح
          </span>
        </div>

        {/* Categorized Navigation Links (All Pages Visible) */}
        <nav
          aria-label="منوی بخش‌ها"
          className="flex-1 w-full flex flex-col items-center gap-1.5 overflow-visible"
        >
          {NAV_CATEGORIES.map((category) => (
            <div
              key={category.id}
              role="group"
              aria-label={category.title}
              className="w-[46px] rounded-xl bg-slate-50/90 border border-slate-200/80 p-1 flex flex-col items-center gap-1 overflow-visible"
            >
              {category.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                const badgeCount = getBadgeCount(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPage(item.id)}
                    aria-label={`${category.title} — ${item.label}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] focus-visible:ring-offset-1 ${
                      isActive
                        ? 'bg-[#0f5864] text-white shadow-xs'
                        : 'text-slate-500 hover:bg-white hover:text-[#0f5864]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {badgeCount > 0 && (
                      <span
                        title={`${badgeCount} سفارش تعیین تکلیف نشده`}
                        className="tabular-nums absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border border-white shadow-xs"
                      >
                        {badgeCount}
                      </span>
                    )}

                    {/* Hover Page Name & Category Callout */}
                    <span
                      role="tooltip"
                      className={`pointer-events-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 ease-out absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 z-50 border shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] ${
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
                      <span className="relative flex flex-col items-start">
                        <span
                          className={`text-[10px] font-semibold ${
                            isActive ? 'text-teal-100' : 'text-slate-400'
                          }`}
                        >
                          {category.title}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span className="relative tabular-nums min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {badgeCount}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Reset Demo Data Button */}
        <div className="pt-2 mt-1.5 border-t border-slate-100 w-full flex flex-col items-center overflow-visible shrink-0">
          <button
            type="button"
            onClick={onRequestReset}
            aria-label="بازنشانی داده‌های نمونه"
            className="group relative w-9 h-9 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <RotateCcw className="w-4 h-4" />
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 ease-out absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-red-700 border border-red-200 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] z-50"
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
            const badgeCount = getBadgeCount(item.id);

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
                {getBadgeCount('in_person_sales') > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {getBadgeCount('in_person_sales')}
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
                {getBadgeCount('management') > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {getBadgeCount('management')}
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
                  onSelectPage('supply_management');
                }}
                className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${
                  activePage === 'supply_management'
                    ? 'bg-[#0f5864]/10 text-[#0f5864]'
                    : 'text-slate-800 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-3">
                  <PackagePlus className="w-5 h-5 shrink-0" />
                  <span>مدیریت تامین</span>
                </span>
                {getBadgeCount('supply_management') > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {getBadgeCount('supply_management')}
                  </span>
                )}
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
                {getBadgeCount('driver') > 0 && (
                  <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {getBadgeCount('driver')}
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
