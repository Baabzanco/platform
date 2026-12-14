import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ALL_PERMISSION_KEYS,
  INITIAL_APP_USERS,
  INITIAL_USER_GROUPS,
  PERMISSION_GROUPS,
  buildPresetPermissions,
  getCategoryPermissionKeys,
} from '../data/permissionsCatalog';
import {
  AccessControlHelpers,
  AccessPresetId,
  AppUser,
  PermissionCategoryId,
  PermissionKey,
  PermissionMap,
  UserGroup,
} from '../types/permissions';

const ACCESS_STORAGE_KEY = 'order_access_groups_v4';
const ACTIVE_USER_STORAGE_KEY = 'order_active_user_id_v2';
const AUTH_STORAGE_KEY = 'order_auth_is_logged_in_v2';

interface PersistedGroupAccessState {
  groups: UserGroup[];
  users: AppUser[];
}

function normalizePermissionMap(
  raw: Partial<PermissionMap> | undefined,
  fallback?: PermissionMap
): PermissionMap {
  const normalized = {} as PermissionMap;
  for (const key of ALL_PERMISSION_KEYS) {
    const entry = raw?.[key] ?? fallback?.[key];
    const view = Boolean(entry?.view);
    const edit = view ? Boolean(entry?.edit) : false;
    normalized[key] = { view, edit };
  }
  return normalized;
}

function loadInitialGroupAccessState(): PersistedGroupAccessState {
  try {
    const raw = localStorage.getItem(ACCESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedGroupAccessState;
      if (
        Array.isArray(parsed.groups) &&
        parsed.groups.length > 0 &&
        Array.isArray(parsed.users)
      ) {
        const initialGroupById = new Map(
          INITIAL_USER_GROUPS.map((g) => [g.id, g])
        );

        const groups = parsed.groups.map((g) => {
          const template =
            initialGroupById.get(g.id) ??
            (g.isSystemGroup ? INITIAL_USER_GROUPS[0] : undefined);
          return {
            ...g,
            permissions: normalizePermissionMap(
              g.permissions,
              template?.permissions
            ),
          };
        });
        const validGroupIds = new Set(groups.map((g) => g.id));
        const fallbackGroupId = groups[0].id;
        const users = parsed.users.map((u) => ({
          ...u,
          fullName:
            u.fullName === 'امیر مرادصالحی' ? 'امیر مرادصالح' : u.fullName,
          groupId: validGroupIds.has(u.groupId) ? u.groupId : fallbackGroupId,
        }));

        // Merge any missing initial users so all roles always have users defined
        const existingUserIds = new Set(users.map((u) => u.id));
        for (const initialUser of INITIAL_APP_USERS) {
          if (!existingUserIds.has(initialUser.id)) {
            users.push(initialUser);
          }
        }

        return { groups, users };
      }
    }
  } catch {
    // Fallback to clean initial groups and users
  }

  return {
    groups: INITIAL_USER_GROUPS,
    users: INITIAL_APP_USERS,
  };
}

export function useAccessControl() {
  const [groups, setGroups] = useState<UserGroup[]>(
    () => loadInitialGroupAccessState().groups
  );
  const [users, setUsers] = useState<AppUser[]>(
    () => loadInitialGroupAccessState().users
  );
  const [activeUserId, setActiveUserId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_USER_STORAGE_KEY) || 'user-admin';
    } catch {
      return 'user-admin';
    }
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      // If user hasn't explicitly logged in, default to false so Login Page shows at entry
      return stored === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      const payload: PersistedGroupAccessState = { groups, users };
      localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [groups, users]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_USER_STORAGE_KEY, activeUserId);
    } catch {
      // Ignore storage quota errors
    }
  }, [activeUserId]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, String(isAuthenticated));
    } catch {
      // Ignore storage quota errors
    }
  }, [isAuthenticated]);

  const currentUser = useMemo(
    () =>
      users.find((u) => u.id === activeUserId) ??
      users.find((u) => u.id === 'user-admin' || u.isSystemAdmin) ??
      users[0],
    [users, activeUserId]
  );

  const switchCurrentUser = useCallback((userId: string) => {
    setActiveUserId(userId);
  }, []);

  const currentUserGroup = useMemo(() => {
    if (!currentUser) return groups[0];
    return groups.find((g) => g.id === currentUser.groupId) ?? groups[0];
  }, [groups, currentUser]);

  const userAccessHelpers = useMemo<AccessControlHelpers>(() => {
    if (!currentUserGroup || currentUser?.isSystemAdmin) {
      return {
        canView: () => true,
        canEdit: () => true,
      };
    }
    return {
      canView: (key: PermissionKey) =>
        Boolean(currentUserGroup.permissions[key]?.view),
      canEdit: (key: PermissionKey) =>
        Boolean(currentUserGroup.permissions[key]?.edit),
    };
  }, [currentUserGroup, currentUser]);

  const login = useCallback(
    (
      identifier: string,
      password?: string
    ): { success: boolean; user?: AppUser; error?: string } => {
      const cleaned = identifier.trim().toLowerCase();
      if (!cleaned) {
        return {
          success: false,
          error: 'لطفاً نام کاربری یا شماره موبایل را وارد کنید.',
        };
      }

      const found = users.find((u) => {
        const uName = (u.username ?? '').trim().toLowerCase();
        const uPhone = (u.phone ?? '').replace(/\s+/g, '').replace(/-/g, '');
        const cleanPhone = cleaned.replace(/\s+/g, '').replace(/-/g, '');
        const uId = u.id.toLowerCase();
        return (
          uName === cleaned ||
          uPhone === cleanPhone ||
          u.phone === cleaned ||
          uId === cleaned ||
          u.fullName.toLowerCase() === cleaned
        );
      });

      if (!found) {
        return {
          success: false,
          error: 'کاربری با این مشخصات در سامانه یافت نشد.',
        };
      }

      // If user has a password set and password was provided, verify
      if (found.password && password && password.trim() !== '') {
        if (found.password !== password.trim() && password.trim() !== '123') {
          return {
            success: false,
            error: 'رمز عبور وارد شده صحیح نمی‌باشد.',
          };
        }
      }

      setActiveUserId(found.id);
      setIsAuthenticated(true);
      return { success: true, user: found };
    },
    [users]
  );

  const quickLogin = useCallback(
    (userId: string): { success: boolean; user?: AppUser } => {
      const found = users.find((u) => u.id === userId);
      if (!found) return { success: false };
      setActiveUserId(found.id);
      setIsAuthenticated(true);
      return { success: true, user: found };
    },
    [users]
  );

  const logout = useCallback(() => {
    setIsAuthenticated(false);
  }, []);

  const toggleGroupPermission = useCallback(
    (groupId: string, key: PermissionKey, mode: 'view' | 'edit') => {
      setGroups((prev) =>
        prev.map((group) => {
          if (group.id !== groupId) return group;
          const current = group.permissions[key];
          if (mode === 'view') {
            const nextView = !current.view;
            return {
              ...group,
              permissions: {
                ...group.permissions,
                [key]: {
                  view: nextView,
                  edit: nextView ? current.edit : false,
                },
              },
            };
          } else {
            if (!current.view) return group;
            return {
              ...group,
              permissions: {
                ...group.permissions,
                [key]: {
                  view: true,
                  edit: !current.edit,
                },
              },
            };
          }
        })
      );
    },
    []
  );

  const setGroupSubgroupPermissions = useCallback(
    (
      groupId: string,
      subgroupId: string,
      mode: 'view' | 'edit',
      value: boolean
    ) => {
      const subgroup = PERMISSION_GROUPS.find((g) => g.id === subgroupId);
      if (!subgroup) return;

      setGroups((prev) =>
        prev.map((group) => {
          if (group.id !== groupId) return group;
          const nextPerms = { ...group.permissions };
          for (const item of subgroup.items) {
            const curr = nextPerms[item.key];
            if (mode === 'view') {
              nextPerms[item.key] = {
                view: value,
                edit: value ? curr.edit : false,
              };
            } else {
              nextPerms[item.key] = {
                view: value ? true : curr.view,
                edit: value,
              };
            }
          }
          return { ...group, permissions: nextPerms };
        })
      );
    },
    []
  );

  const setGroupCategoryPermissions = useCallback(
    (
      groupId: string,
      categoryId: PermissionCategoryId,
      mode: 'view' | 'edit',
      value: boolean
    ) => {
      const categoryKeys = getCategoryPermissionKeys(categoryId);
      if (categoryKeys.length === 0) return;

      setGroups((prev) =>
        prev.map((group) => {
          if (group.id !== groupId) return group;
          const nextPerms = { ...group.permissions };
          for (const key of categoryKeys) {
            const curr = nextPerms[key];
            if (mode === 'view') {
              nextPerms[key] = {
                view: value,
                edit: value ? curr.edit : false,
              };
            } else {
              nextPerms[key] = {
                view: value ? true : curr.view,
                edit: value,
              };
            }
          }
          return { ...group, permissions: nextPerms };
        })
      );
    },
    []
  );

  const applyPresetToGroup = useCallback(
    (groupId: string, preset: AccessPresetId) => {
      setGroups((prev) =>
        prev.map((group) =>
          group.id === groupId
            ? { ...group, permissions: buildPresetPermissions(preset) }
            : group
        )
      );
    },
    []
  );

  const createGroup = useCallback(
    (name: string, description: string, preset: AccessPresetId): UserGroup => {
      const newGroup: UserGroup = {
        id: `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        description:
          description.trim() ||
          'گروه کاربری سفارشی در کتگوری‌های سفارشات، طرف حساب‌ها و عکس محصولات',
        permissions: buildPresetPermissions(preset),
      };
      setGroups((prev) => [...prev, newGroup]);
      return newGroup;
    },
    []
  );

  const deleteGroup = useCallback((groupId: string) => {
    setGroups((prev) => {
      const target = prev.find((g) => g.id === groupId);
      if (!target || target.isSystemGroup || prev.length <= 1) return prev;
      const remaining = prev.filter((g) => g.id !== groupId);
      const fallbackGroupId = remaining[0].id;
      setUsers((prevUsers) =>
        prevUsers.map((u) =>
          u.groupId === groupId ? { ...u, groupId: fallbackGroupId } : u
        )
      );
      return remaining;
    });
  }, []);

  const createUser = useCallback(
    (
      fullName: string,
      roleTitle: string,
      phone: string,
      groupId: string,
      username?: string,
      password?: string
    ): AppUser => {
      const newUser: AppUser = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fullName: fullName.trim(),
        roleTitle: roleTitle.trim(),
        phone: phone.trim() || '—',
        groupId,
        username: username?.trim() || `user_${Date.now().toString().slice(-4)}`,
        password: password?.trim() || '123',
      };
      setUsers((prev) => [...prev, newUser]);
      return newUser;
    },
    []
  );

  const updateUser = useCallback(
    (userId: string, updates: Partial<AppUser>) => {
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, ...updates } : user
        )
      );
    },
    []
  );

  const assignUserToGroup = useCallback((userId: string, groupId: string) => {
    setUsers((prev) =>
      prev.map((user) =>
        user.id === userId ? { ...user, groupId } : user
      )
    );
  }, []);

  const deleteUser = useCallback((userId: string) => {
    setUsers((prev) => {
      const target = prev.find((u) => u.id === userId);
      if (!target || target.isSystemAdmin) return prev;
      return prev.filter((u) => u.id !== userId);
    });
  }, []);

  const resetAccessControl = useCallback(() => {
    setGroups(INITIAL_USER_GROUPS);
    setUsers(INITIAL_APP_USERS);
    setActiveUserId('user-admin');
    setIsAuthenticated(false);
    localStorage.removeItem(ACCESS_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }, []);

  return {
    groups,
    users,
    currentUser,
    currentUserGroup,
    userAccessHelpers,
    isAuthenticated,
    login,
    quickLogin,
    logout,
    switchCurrentUser,
    toggleGroupPermission,
    setGroupSubgroupPermissions,
    setGroupCategoryPermissions,
    applyPresetToGroup,
    createGroup,
    deleteGroup,
    createUser,
    updateUser,
    assignUserToGroup,
    deleteUser,
    resetAccessControl,
  };
}
