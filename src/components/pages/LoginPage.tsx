import React, { useState } from 'react';
import {
  ArrowLeft,
  Boxes,
  Check,
  Eye,
  EyeOff,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogIn,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Truck,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { AppUser, UserGroup } from '../../types/permissions';

interface LoginPageProps {
  users: AppUser[];
  groups: UserGroup[];
  onLogin: (
    identifier: string,
    password?: string
  ) => { success: boolean; user?: AppUser; error?: string };
  onQuickLogin: (userId: string) => { success: boolean; user?: AppUser };
}

interface RoleVisualConfig {
  icon: React.FC<{ className?: string }>;
  badgeColor: string;
  bgLight: string;
  borderColor: string;
  tagText: string;
}

const ROLE_VISUALS: Record<string, RoleVisualConfig> = {
  'group-admins': {
    icon: ShieldCheck,
    badgeColor: 'bg-indigo-600 text-white',
    bgLight: 'bg-indigo-50/50',
    borderColor: 'border-indigo-300 hover:border-indigo-500',
    tagText: 'دسترسی کامل مدیریت',
  },
  'group-sales': {
    icon: FilePlus2,
    badgeColor: 'bg-blue-600 text-white',
    bgLight: 'bg-blue-50/50',
    borderColor: 'border-blue-300 hover:border-blue-500',
    tagText: 'فروش و ثبت سفارش',
  },
  'group-management': {
    icon: ShieldAlert,
    badgeColor: 'bg-purple-600 text-white',
    bgLight: 'bg-purple-50/50',
    borderColor: 'border-purple-300 hover:border-purple-500',
    tagText: 'تایید اعتبارات و بازرگانی',
  },
  'group-production': {
    icon: Factory,
    badgeColor: 'bg-amber-600 text-white',
    bgLight: 'bg-amber-50/50',
    borderColor: 'border-amber-300 hover:border-amber-500',
    tagText: 'صف تولید و توزین',
  },
  'group-finance': {
    icon: FileSpreadsheet,
    badgeColor: 'bg-emerald-600 text-white',
    bgLight: 'bg-emerald-50/50',
    borderColor: 'border-emerald-300 hover:border-emerald-500',
    tagText: 'صدور فاکتور و حسابداری',
  },
  'group-shipping': {
    icon: Truck,
    badgeColor: 'bg-cyan-700 text-white',
    bgLight: 'bg-cyan-50/50',
    borderColor: 'border-cyan-300 hover:border-cyan-500',
    tagText: 'ارسال و لجستیک توزیع',
  },
  'group-drivers': {
    icon: Navigation,
    badgeColor: 'bg-teal-700 text-white',
    bgLight: 'bg-teal-50/50',
    borderColor: 'border-teal-300 hover:border-teal-500',
    tagText: 'پنل راننده و تحویل بار',
  },
  'group-viewers': {
    icon: Eye,
    badgeColor: 'bg-slate-700 text-white',
    bgLight: 'bg-slate-50/60',
    borderColor: 'border-slate-300 hover:border-slate-500',
    tagText: 'ناظر (فقط مشاهده)',
  },
};

export const LoginPage: React.FC<LoginPageProps> = ({
  users,
  groups,
  onLogin,
  onQuickLogin,
}) => {
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedQuickUser, setSelectedQuickUser] = useState<AppUser | null>(
    () => users.find((u) => u.username === 'admin') ?? users[0] ?? null
  );

  // Group users by group to show 1 primary user for each role
  const representativeUsers = React.useMemo(() => {
    const list: Array<{ user: AppUser; group: UserGroup }> = [];
    const seenGroups = new Set<string>();

    // First ensure 1 representative per group in initial order
    for (const group of groups) {
      const match = users.find((u) => u.groupId === group.id);
      if (match && !seenGroups.has(group.id)) {
        seenGroups.add(group.id);
        list.push({ user: match, group });
      }
    }

    return list;
  }, [users, groups]);

  const handleSelectQuickUser = (user: AppUser) => {
    setSelectedQuickUser(user);
    setIdentifier(user.username || user.phone);
    setPassword(user.password || '123');
    setErrorMessage('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const res = onLogin(identifier, password);
    if (!res.success) {
      setErrorMessage(res.error || 'مشخصات وارد شده معتبر نمی‌باشد.');
    }
  };

  const handleDirectQuickLogin = (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    onQuickLogin(userId);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-[#0f5864]/5 flex flex-col justify-between text-slate-800"
    >
      {/* Top Brand Header */}
      <header className="px-6 py-4 sm:px-10 border-b border-slate-200/80 bg-white/80 backdrop-blur-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0f5864] text-white flex items-center justify-center shadow-md shadow-[#0f5864]/20">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
              سامانه یکپارچه مدیریت سفارشات و زنجیره توزیع
            </h1>
            <p className="text-xs text-slate-500">
              مدیریت تولید، صدور فاکتور، ارسال، توزیع و حسابداری مشتریان
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 bg-slate-100/90 px-3 py-1.5 rounded-full border border-slate-200">
          <Zap className="w-3.5 h-3.5 text-amber-600" />
          <span>پرتال تست و دمو با ۸ نقش سازمانی فعال</span>
        </div>
      </header>

      {/* Main Dual-Column Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Login Form */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xl shadow-slate-200/50 p-6 sm:p-8">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#0f5864]/10 text-[#0f5864] mb-2.5">
                <LogIn className="w-3.5 h-3.5" />
                ورود به حساب کاربری
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                خوش آمدید
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                نام کاربری یا شماره موبایل خود را وارد کنید یا یکی از نقش‌های
                بخش روبرو را لمس نمایید.
              </p>
            </div>

            {/* Hint banner when a quick role is selected */}
            {selectedQuickUser && (
              <div className="mb-5 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  مشخصات <strong>{selectedQuickUser.fullName}</strong> (
                  {selectedQuickUser.roleTitle}) در فرم درج شد. اکنون روی دکمه{' '}
                  <strong className="text-amber-950 font-bold">
                    «ورود به سامانه»
                  </strong>{' '}
                  بزنید.
                </div>
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نام کاربری یا شماره موبایل
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    dir="ltr"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="admin یا 0912-100-1001"
                    className="w-full h-11 pr-10 pl-3 text-sm bg-slate-50/60 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/20 transition-all font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  رمز عبور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="رمز عبور (پیش‌فرض: 123)"
                    className="w-full h-11 pr-10 pl-10 text-sm bg-slate-50/60 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] focus:ring-2 focus:ring-[#0f5864]/20 transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                    aria-label={showPassword ? 'مخفی‌سازی رمز' : 'نمایش رمز'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0f5864] focus:ring-[#0f5864] accent-[#0f5864]"
                  />
                  <span>مرا به خاطر بسپار</span>
                </label>

                <span className="text-[11px] text-slate-400">
                  رمز پیش‌فرض تمام کاربران: ۱۲۳
                </span>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-[#0f5864] text-white hover:bg-[#0b434d] active:scale-[0.99] shadow-lg shadow-[#0f5864]/20 transition-all"
              >
                <span>ورود به سامانه</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Helper Footer */}
            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                قابلیت تغییر آسان نقش‌ها بعد از ورود
              </span>
              <span className="font-semibold text-[#0f5864]">نسخه دمو سازمانی</span>
            </div>
          </section>

          {/* Right Column: 8 Roles Quick Access Cards */}
          <section className="lg:col-span-7 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" />
                  <span>دسترسی سریع با نقش‌های کاربری (ویژه تست و دمو)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  با کلیک روی هر نقش، اطلاعات کاربر در فرم وارد می‌شود و فقط دکمه
                  ورود را می‌زنید:
                </p>
              </div>

              <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                ۸ نقش تعریف‌شده
              </span>
            </div>

            {/* Grid of Representative Users for Each Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {representativeUsers.map(({ user, group }) => {
                const isSelected = selectedQuickUser?.id === user.id;
                const visual =
                  ROLE_VISUALS[group.id] || ROLE_VISUALS['group-viewers'];
                const RoleIcon = visual.icon;

                return (
                  <div
                    key={user.id}
                    onClick={() => handleSelectQuickUser(user)}
                    className={`relative text-right p-3.5 rounded-xl border-2 transition-all cursor-pointer select-none flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0f5864] bg-white shadow-md ring-2 ring-[#0f5864]/20'
                        : `${visual.borderColor} bg-white/90 hover:bg-white hover:shadow-sm`
                    }`}
                  >
                    {/* Top Row: Role Icon + Tag + Selection Check */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs ${visual.badgeColor}`}
                        >
                          <RoleIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block text-xs font-bold text-slate-900">
                            {group.name}
                          </span>
                          <span className="block text-[10px] text-slate-500 font-medium">
                            {visual.tagText}
                          </span>
                        </div>
                      </div>

                      {isSelected ? (
                        <span className="w-5 h-5 rounded-full bg-[#0f5864] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full border border-slate-300 shrink-0" />
                      )}
                    </div>

                    {/* Middle: User Name & Role Title */}
                    <div className="bg-slate-50/80 rounded-lg p-2.5 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-800 block">
                          {user.fullName}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          {user.roleTitle}
                        </span>
                      </div>
                      <div className="text-left font-mono text-[11px] text-slate-500">
                        <span className="block font-semibold text-slate-700">
                          @{user.username}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          رمز: ۱۲۳
                        </span>
                      </div>
                    </div>

                    {/* Bottom Actions: Click card to fill OR 1-click enter */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
                      <span className="text-slate-500 font-medium inline-flex items-center gap-1">
                        {isSelected ? (
                          <strong className="text-[#0f5864]">انتخاب شده برای ورود</strong>
                        ) : (
                          'کلیک جهت جایگذاری در فرم'
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => handleDirectQuickLogin(e, user.id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0f5864]/10 text-[#0f5864] hover:bg-[#0f5864] hover:text-white transition-colors whitespace-nowrap"
                      >
                        ورود مستقیم
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Note below quick access cards */}
            <div className="p-3.5 rounded-xl bg-slate-100/70 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0f5864] shrink-0" />
              <span>
                همچنین می‌توانید از منوی مدیریت کاربران در داخل سامانه، نقش‌های
                جدید بسازید، کاربر اضافه کنید یا دسترسی‌های هر گروه را سفارشی‌سازی
                نمایید.
              </span>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-3 border-t border-slate-200/80 bg-white/60 text-center text-xs text-slate-500">
        سامانه جامع مدیریت و توزیع سفارشات — طراحی‌شده با معماری کنترل دسترسی مبتنی بر نقش (RBAC)
      </footer>
    </div>
  );
};
