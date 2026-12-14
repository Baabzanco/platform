import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Factory,
  FilePlus2,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogIn,
  Navigation,
  Phone,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AppUser, UserGroup } from '../../types/permissions';
import { toPersianDigits } from '../../utils/jalaliCalendar';

interface UsersPageProps {
  users: AppUser[];
  groups: UserGroup[];
  currentUser: AppUser | null;
  onSwitchUser: (userId: string) => void;
  onCreateUser: (
    fullName: string,
    roleTitle: string,
    phone: string,
    groupId: string,
    username?: string,
    password?: string
  ) => AppUser;
  onUpdateUser: (
    userId: string,
    updates: Partial<
      Pick<
        AppUser,
        'fullName' | 'roleTitle' | 'phone' | 'groupId' | 'username' | 'password'
      >
    >
  ) => void;
  onAssignUserToGroup: (userId: string, groupId: string) => void;
  onDeleteUser: (userId: string) => void;
  onNavigateToAccess: () => void;
}

const GROUP_VISUALS: Record<
  string,
  {
    icon: React.FC<{ className?: string }>;
    color: string;
    badgeBg: string;
    border: string;
    accent: string;
  }
> = {
  'group-admins': {
    icon: ShieldCheck,
    color: 'text-indigo-700',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    border: 'border-indigo-300',
    accent: 'bg-indigo-600 text-white',
  },
  'group-sales': {
    icon: FilePlus2,
    color: 'text-blue-700',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    border: 'border-blue-300',
    accent: 'bg-blue-600 text-white',
  },
  'group-management': {
    icon: ShieldAlert,
    color: 'text-purple-700',
    badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
    border: 'border-purple-300',
    accent: 'bg-purple-600 text-white',
  },
  'group-production': {
    icon: Factory,
    color: 'text-amber-700',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
    border: 'border-amber-300',
    accent: 'bg-amber-600 text-white',
  },
  'group-finance': {
    icon: FileSpreadsheet,
    color: 'text-emerald-700',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    border: 'border-emerald-300',
    accent: 'bg-emerald-600 text-white',
  },
  'group-shipping': {
    icon: Truck,
    color: 'text-cyan-700',
    badgeBg: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    border: 'border-cyan-300',
    accent: 'bg-cyan-700 text-white',
  },
  'group-drivers': {
    icon: Navigation,
    color: 'text-teal-700',
    badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
    border: 'border-teal-300',
    accent: 'bg-teal-700 text-white',
  },
  'group-viewers': {
    icon: Eye,
    color: 'text-slate-700',
    badgeBg: 'bg-slate-50 text-slate-700 border-slate-200',
    border: 'border-slate-300',
    accent: 'bg-slate-700 text-white',
  },
};

export const UsersPage: React.FC<UsersPageProps> = ({
  users,
  groups,
  currentUser,
  onSwitchUser,
  onCreateUser,
  onUpdateUser,
  onAssignUserToGroup,
  onDeleteUser,
  onNavigateToAccess,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);

  // Form states for add user
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('123');
  const [newGroupId, setNewGroupId] = useState(groups[0]?.id || 'group-sales');
  const [formError, setFormError] = useState('');

  // Form states for edit user
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editGroupId, setEditGroupId] = useState('');

  const groupById = useMemo(() => {
    return new Map(groups.map((g) => [g.id, g]));
  }, [groups]);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (groupFilter !== 'all' && u.groupId !== groupFilter) {
        return false;
      }
      if (!query) return true;
      const gName = (groupById.get(u.groupId)?.name ?? '').toLowerCase();
      const uPhone = (u.phone ?? '').toLowerCase();
      const uName = (u.fullName ?? '').toLowerCase();
      const uRole = (u.roleTitle ?? '').toLowerCase();
      const uUsername = (u.username ?? '').toLowerCase();
      return (
        uName.includes(query) ||
        uRole.includes(query) ||
        uPhone.includes(query) ||
        uUsername.includes(query) ||
        gName.includes(query)
      );
    });
  }, [users, searchQuery, groupFilter, groupById]);

  const openAddModal = () => {
    setNewName('');
    setNewRole('');
    setNewPhone('');
    setNewUsername('');
    setNewPassword('123');
    setNewGroupId(groups[0]?.id || 'group-sales');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('لطفاً نام و نام خانوادگی را وارد کنید.');
      return;
    }
    if (!newRole.trim()) {
      setFormError('لطفاً سمت شغلی کاربر را مشخص کنید.');
      return;
    }

    onCreateUser(
      newName.trim(),
      newRole.trim(),
      newPhone.trim() || '—',
      newGroupId,
      newUsername.trim() || undefined,
      newPassword.trim() || '123'
    );
    setIsAddModalOpen(false);
  };

  const openEditModal = (user: AppUser) => {
    setEditingUser(user);
    setEditName(user.fullName);
    setEditRole(user.roleTitle);
    setEditPhone(user.phone || '');
    setEditUsername(user.username || '');
    setEditPassword(user.password || '123');
    setEditGroupId(user.groupId);
    setFormError('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editName.trim()) {
      setFormError('نام و نام خانوادگی نمی‌تواند خالی باشد.');
      return;
    }
    if (!editRole.trim()) {
      setFormError('سمت شغلی نمی‌تواند خالی باشد.');
      return;
    }

    onUpdateUser(editingUser.id, {
      fullName: editName.trim(),
      roleTitle: editRole.trim(),
      phone: editPhone.trim() || '—',
      username: editUsername.trim() || editingUser.username,
      password: editPassword.trim() || editingUser.password,
      groupId: editGroupId,
    });
    setEditingUser(null);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 text-slate-800">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0f5864] mb-1">
            <Users className="w-4 h-4" />
            <span>پرتال مدیریت کاربران و نقش‌های سازمانی</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            مدیریت کاربران و دسترسی‌ها
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            تعریف کاربران برای هر نقش، تغییر گروه دسترسی و ورود مستقیم با هویت هر
            کاربر جهت تست فرآیندها
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onNavigateToAccess}
            className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs inline-flex items-center gap-2 transition-colors"
          >
            <Shield className="w-4 h-4 text-[#0f5864]" />
            <span>تنظیمات مجوزها و نقش‌ها</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d] shadow-sm shadow-[#0f5864]/25 inline-flex items-center gap-2 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>افزودن کاربر جدید</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="block text-xs font-medium text-slate-500">
              کل کاربران
            </span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums">
              {toPersianDigits(users.length)}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="block text-xs font-medium text-slate-500">
              نقش‌های تعریف‌شده
            </span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums">
              {toPersianDigits(groups.length)}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="block text-xs font-medium text-slate-500">
              کاربران ادمین سیستم
            </span>
            <span className="text-xl sm:text-2xl font-black text-indigo-700 tabular-nums">
              {toPersianDigits(users.filter((u) => u.isSystemAdmin).length)}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs flex items-center justify-between bg-emerald-50/20">
          <div>
            <span className="block text-xs font-semibold text-emerald-800">
              کاربر فعال جاری
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-900 block truncate max-w-[130px]">
              {currentUser?.fullName ?? 'امیر مرادصالح'}
            </span>
            <span className="text-[10px] text-emerald-700 font-medium">
              {currentUser?.roleTitle ?? 'مدیر کل'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search and Role Filter Tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو بر اساس نام، سمت شغلی، شماره موبایل یا نام کاربری..."
              className="w-full h-10 pr-10 pl-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864]"
            />
          </div>

          <span className="text-xs font-medium text-slate-500 tabular-nums shrink-0">
            نمایش {toPersianDigits(filteredUsers.length)} از{' '}
            {toPersianDigits(users.length)} کاربر
          </span>
        </div>

        {/* Group Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              groupFilter === 'all'
                ? 'bg-[#0f5864] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            همه نقش‌ها ({toPersianDigits(users.length)})
          </button>

          {groups.map((group) => {
            const count = users.filter((u) => u.groupId === group.id).length;
            const isSelected = groupFilter === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setGroupFilter(group.id)}
                className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#0f5864] text-white font-bold shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{group.name}</span>
                <span className="opacity-75 text-[11px] tabular-nums">
                  ({toPersianDigits(count)})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Users Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUsers.map((user) => {
          const group = groupById.get(user.groupId) ?? groups[0];
          const isCurrent = currentUser?.id === user.id;
          const visual =
            GROUP_VISUALS[group?.id || ''] || GROUP_VISUALS['group-viewers'];
          const GroupIcon = visual.icon;

          return (
            <div
              key={user.id}
              className={`bg-white rounded-2xl border-2 transition-all p-5 flex flex-col justify-between gap-4 shadow-xs relative ${
                isCurrent
                  ? 'border-emerald-500 ring-2 ring-emerald-500/15 shadow-md'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Card Top: Avatar, Name, Current Badge */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${visual.accent}`}
                  >
                    <GroupIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900">
                        {user.fullName}
                      </h3>
                      {user.isSystemAdmin && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                          مدیر کل
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 block mt-0.5">
                      {user.roleTitle}
                    </span>
                  </div>
                </div>

                {isCurrent && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                    کاربر جاری
                  </span>
                )}
              </div>

              {/* Card Middle: Group Badge & Quick Reassign */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">
                    نقش / گروه دسترسی:
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${visual.badgeBg}`}
                  >
                    <GroupIcon className="w-3.5 h-3.5" />
                    {group.name}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">نام کاربری:</span>
                    <span className="font-mono font-bold text-slate-800" dir="ltr">
                      @{user.username || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">شماره موبایل:</span>
                    <span className="font-mono tabular-nums text-slate-800" dir="ltr">
                      {user.phone}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">رمز عبور دمو:</span>
                    <span className="font-mono text-slate-600" dir="ltr">
                      {user.password || '123'}
                    </span>
                  </div>
                </div>

                {/* Inline Change Group Dropdown */}
                <div className="flex items-center gap-2 pt-0.5">
                  <label
                    htmlFor={`group-select-${user.id}`}
                    className="text-[11px] text-slate-500 whitespace-nowrap"
                  >
                    تغییر گروه:
                  </label>
                  <select
                    id={`group-select-${user.id}`}
                    value={user.groupId}
                    onChange={(e) => onAssignUserToGroup(user.id, e.target.value)}
                    className="flex-1 h-8 px-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-[#0f5864]"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Card Bottom: Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchUser(user.id)}
                  disabled={isCurrent}
                  className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    isCurrent
                      ? 'bg-slate-100 text-slate-400 cursor-default'
                      : 'bg-[#0f5864]/10 text-[#0f5864] hover:bg-[#0f5864] hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isCurrent ? 'کاربر انتخاب‌شده' : 'ورود با این کاربر'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openEditModal(user)}
                  title="ویرایش مشخصات"
                  aria-label={`ویرایش مشخصات ${user.fullName}`}
                  className="w-9 h-9 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                {!user.isSystemAdmin && (
                  <button
                    type="button"
                    onClick={() => onDeleteUser(user.id)}
                    title="حذف کاربر"
                    aria-label={`حذف کاربر ${user.fullName}`}
                    className="w-9 h-9 rounded-xl border border-red-200 text-red-600 hover:bg-red-600 hover:text-white flex items-center justify-center transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ADD USER MODAL */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0f5864]" />
                <span>تعریف کاربر سازمانی جدید</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثلاً: محمد نادری"
                  className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سمت شغلی / عنوان
                </label>
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="مثلاً: کارشناس ارشد فروش مویرگی"
                  className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0912-345-6789"
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نام کاربری لاگین
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="naderi"
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رمز عبور ورود
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="123"
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نقش / گروه دسترسی
                  </label>
                  <select
                    value={newGroupId}
                    onChange={(e) => setNewGroupId(e.target.value)}
                    className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:border-[#0f5864]"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d]"
                >
                  افزودن کاربر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#0f5864]" />
                <span>ویرایش کاربر: {editingUser.fullName}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سمت شغلی
                </label>
                <input
                  type="text"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نام کاربری لاگین
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رمز عبور
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:bg-white focus:border-[#0f5864] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نقش / گروه دسترسی
                  </label>
                  <select
                    value={editGroupId}
                    onChange={(e) => setEditGroupId(e.target.value)}
                    className="w-full h-10 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:border-[#0f5864]"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#0f5864] hover:bg-[#0b434d]"
                >
                  ذخیره تغییرات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
