import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  LogOut,
  MonitorPlay,
  MoreHorizontal,
  Navigation,
  PackagePlus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Store,
  Truck,
  UserCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { Department } from '../types/order';
import { AccessControlHelpers, AppUser, UserGroup } from '../types/permissions';
import { canUserAccessDepartment } from '../utils/accessHelpers';

interface SidebarProps {
  activePage: Department;
  onSelectPage: (page: Department) => void;
  pendingCounts: Partial<Record<Department, number>>;
  onRequestReset: () => void;
  access: AccessControlHelpers;
  currentUser?: AppUser | null;
  currentUserGroup?: UserGroup | null;
  onLogout?: () => void;
  onSwitchUser?: (userId: string) => void;
  users?: AppUser[];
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
      {
        id: 'display_price_list',
        label: 'لیست نمایشی قیمت',
        shortLabel: 'لیست نمایشی',
        icon: FileSpreadsheet,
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
    id: 'returns',
    title: 'مرجوعی‌ها',
    items: [
      {
        id: 'returns',
        label: 'مرجوعی‌ها (مشترک تولید و ارسال)',
        shortLabel: 'مرجوعی‌ها',
        icon: RotateCcw,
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
    title: 'کاربران و دسترسی',
    items: [
      {
        id: 'users',
        label: 'مدیریت کاربران',
        shortLabel: 'کاربران',
        icon: UserCheck,
      },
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
  access,
  currentUser,
  currentUserGroup,
  onLogout,
  onSwitchUser: _onSwitchUser,
  users: _users,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const getBadgeCount = (id: Department) => pendingCounts[id] ?? 0;

  const canAccessUsers = useMemo(
    () =>
      canUserAccessDepartment('users', access, currentUser, currentUserGroup),
    [access, currentUser, currentUserGroup]
  );

  const canResetData = useMemo(
    () =>
      Boolean(
        currentUser?.isSystemAdmin ||
          currentUserGroup?.id === 'group-admins' ||
          access.canView('action_reset_data')
      ),
    [access, currentUser, currentUserGroup]
  );

  const visibleCategories = useMemo(() => {
    return NAV_CATEGORIES.map((category) => ({
      ...category,
      items: category.items.filter((item) =>
        canUserAccessDepartment(item.id, access, currentUser, currentUserGroup)
      ),
    })).filter((category) => category.items.length > 0);
  }, [access, currentUser, currentUserGroup]);

  const allowedNavItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) =>
        canUserAccessDepartment(item.id, access, currentUser, currentUserGroup)
      ),
    [access, currentUser, currentUserGroup]
  );

  const { primaryMobileItems, overflowMobileItems } = useMemo(() => {
    if (allowedNavItems.length <= 4) {
      return {
        primaryMobileItems: allowedNavItems,
        overflowMobileItems: [] as NavItemConfig[],
      };
    }

    const preferredPrimary = MOBILE_PRIMARY_TABS.map((tabId) =>
      allowedNavItems.find((item) => item.id === tabId)
    ).filter((item): item is NavItemConfig => Boolean(item));

    const chosenIds = new Set(preferredPrimary.map((i) => i.id));
    for (const item of allowedNavItems) {
      if (preferredPrimary.length >= 4) break;
      if (!chosenIds.has(item.id)) {
        preferredPrimary.push(item);
        chosenIds.add(item.id);
      }
    }

    return {
      primaryMobileItems: preferredPrimary.slice(0, 4),
      overflowMobileItems: allowedNavItems.filter(
        (item) => !chosenIds.has(item.id)
      ),
    };
  }, [allowedNavItems]);

  const isMoreActive = overflowMobileItems.some(
    (item) => item.id === activePage
  );

  const moreBadgeCount = overflowMobileItems.reduce(
    (sum, item) => sum + getBadgeCount(item.id),
    0
  );

  return (
    <>
      {/* Desktop Side Rail (hidden on mobile) */}
      <aside className="no-print hidden md:flex relative w-[72px] shrink-0 bg-white border-l border-slate-200 flex-col items-center py-2.5 z-30 overflow-visible select-none">
        {/* Dynamic User Profile */}
        <div
          onClick={canAccessUsers ? () => onSelectPage('users') : undefined}
          className={`group relative flex flex-col items-center text-center px-1 mb-2.5 shrink-0 ${
            canAccessUsers ? 'cursor-pointer' : 'cursor-default'
          }`}
          title={
            canAccessUsers
              ? 'مشاهده پروفایل و مدیریت کاربران'
              : `${currentUser?.fullName ?? 'کاربر'} (${currentUser?.roleTitle ?? ''})`
          }
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center mb-1 border bg-[#0f5864]/10 text-[#0f5864] border-[#0f5864]/25 ${
              canAccessUsers ? 'group-hover:scale-105 transition-transform' : ''
            }`}
          >
            <UserCircle2 className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-semibold text-slate-700 leading-tight truncate max-w-[64px]">
            {currentUser?.fullName ?? 'امیر مرادصالح'}
          </span>
          <span className="text-[8px] text-slate-400 truncate max-w-[64px]">
            {currentUser?.roleTitle ?? 'مدیر کل'}
          </span>
        </div>

        {/* Categorized Navigation Links (Filtered by User Permissions) */}
        <nav
          aria-label="منوی بخش‌ها"
          className="flex-1 w-full flex flex-col items-center gap-1.5 overflow-visible"
        >
          {visibleCategories.map((category) => (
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

        {/* Reset Demo Data & Logout Buttons */}
        <div className="pt-2 mt-1.5 border-t border-slate-100 w-full flex flex-col items-center gap-1.5 overflow-visible shrink-0">
          {canResetData && (
            <button
              type="button"
              onClick={onRequestReset}
              aria-label="بازنشانی داده‌های نمونه"
              className="group relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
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
          )}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="خروج از حساب کاربری"
              className="group relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <LogOut className="w-4 h-4" />
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 ease-out absolute right-full mr-3 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-red-700 border border-red-200 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.16)] z-50"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -translate-y-1/2 -right-[5px] w-2.5 h-2.5 rotate-45 bg-white border-t border-r border-red-200"
                />
                <span className="relative">خروج از حساب کاربری</span>
              </span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Fixed Bottom Navigation Bar (Thumb-Zone Ergonomic) */}
      <nav
        aria-label="ناوبری موبایل"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="flex items-center justify-around h-16 px-1">
          {primaryMobileItems.map((item) => {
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
                className={`relative flex-1 flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors ${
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

          {/* More / Account Sheet Trigger */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={`relative flex-1 flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors ${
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
                  <div className="text-sm font-bold text-slate-900">
                    {currentUser?.fullName ?? 'امیر مرادصالح'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {currentUser?.roleTitle ?? 'پنل مدیریت سفارشات'}
                  </div>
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

            <div className="p-3 space-y-1.5 max-h-[70vh] overflow-y-auto">
              {overflowMobileItems.map((item) => {
                const Icon = item.icon;
                const badgeCount = getBadgeCount(item.id);
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onSelectPage(item.id);
                    }}
                    className={`w-full min-h-[48px] px-4 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#0f5864]/10 text-[#0f5864]'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-5 h-5 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span className="tabular-nums min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}

              {overflowMobileItems.length > 0 && (
                <div className="my-2 border-t border-slate-100" />
              )}

              {canResetData && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onRequestReset();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <RotateCcw className="w-5 h-5 shrink-0 text-amber-600" />
                  <span>بازنشانی داده‌های نمونه</span>
                </button>
              )}

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onLogout();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-bold text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span>خروج از حساب کاربری</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
