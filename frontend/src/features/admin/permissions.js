
import { ADMIN_ROLES } from "./roles";

export const ROLE_PERMISSIONS = {
  [ADMIN_ROLES.FOUNDER]: [
    "dashboard",
    "products",
    "orders",
    "inventory",
    "team",
    "auditlogs",
    "catalogWrite",
    "orderWrite",
    "teamWrite",
  ],

  [ADMIN_ROLES.CO_FOUNDER]: [
    "dashboard",
    "products",
    "orders",
    "inventory",
    "team",
    "auditlogs",
    "catalogWrite",
    "orderWrite",
    "teamWrite",
  ],

  [ADMIN_ROLES.OPERATIONS_MANAGER]: [
    "dashboard",
    "orders",
    "team",
    "orderWrite",
  ],

  [ADMIN_ROLES.CATALOG_ADMIN]: [
    "dashboard",
    "products",
    "inventory",
    "catalogWrite",
  ],

  [ADMIN_ROLES.SUPPORT_AGENT]: [
    "dashboard",
    "orders",
  ],
};

export const hasPermission = (role, permission) => {
  return ROLE_PERMISSIONS[role]?.includes(permission) || false;
};
