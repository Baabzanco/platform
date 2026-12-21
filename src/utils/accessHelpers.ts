import { Department } from '../types/order';
import { AccessControlHelpers, AppUser, UserGroup } from '../types/permissions';

/**
 * Checks whether a given user and their active role/group have permission
 * to view and access a specific application department/section.
 */
export function canUserAccessDepartment(
  dept: Department,
  access: AccessControlHelpers,
  user?: AppUser | null,
  group?: UserGroup | null
): boolean {
  // System admins or users in admin group have unrestricted access to all departments
  if (user?.isSystemAdmin || group?.id === 'group-admins') {
    return true;
  }

  switch (dept) {
    case 'sales':
    case 'in_person_sales':
      return access.canView('section_sales');

    case 'customers':
      return access.canView('section_customers_list');

    case 'management':
      return access.canView('section_management');

    case 'production':
    case 'inventory':
      return access.canView('section_production');

    case 'supply_management':
      return access.canView('section_supply_management');

    case 'finance':
      return access.canView('section_finance');

    case 'shipping':
      return access.canView('section_shipping');

    case 'returns':
      return (
        access.canView('section_production') ||
        access.canView('section_shipping')
      );

    case 'driver':
      return access.canView('section_driver');

    case 'access':
    case 'users':
      return access.canView('section_access_control');

    case 'product_photos':
      return (
        access.canView('section_product_photos') ||
        access.canView('section_training_videos')
      );

    case 'display_price_list':
      return (
        access.canView('section_sales') ||
        access.canView('section_production') ||
        access.canView('section_management')
      );

    default:
      return false;
  }
}

const ORDERED_DEPARTMENTS: Department[] = [
  'sales',
  'in_person_sales',
  'production',
  'inventory',
  'supply_management',
  'management',
  'finance',
  'shipping',
  'returns',
  'driver',
  'customers',
  'product_photos',
  'users',
  'access',
];

/**
 * Resolves the best accessible department for a user, preferring `preferred`
 * if accessible, otherwise falling back to the first allowed department.
 */
export function resolveAllowedPageForUser(
  preferred: Department,
  access: AccessControlHelpers,
  user?: AppUser | null,
  group?: UserGroup | null
): Department {
  if (canUserAccessDepartment(preferred, access, user, group)) {
    return preferred;
  }
  const firstAllowed = ORDERED_DEPARTMENTS.find((dept) =>
    canUserAccessDepartment(dept, access, user, group)
  );
  return firstAllowed ?? 'product_photos';
}

