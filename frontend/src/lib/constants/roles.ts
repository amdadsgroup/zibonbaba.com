/**
 * Centralized Roles, Permissions & Status Enums for Zibonbaba.com
 * Single Source of Truth across Customer, Seller, Reseller, Delivery, and Unified Admin portals.
 */

// User Roles (Unified Admin architecture — no separate SUPER_ADMIN role)
export enum UserRole {
  ADMIN = 'ADMIN',
  FINANCE_ADMIN = 'FINANCE_ADMIN',
  OPERATIONS_MANAGER = 'OPERATIONS_MANAGER',
  SUPPORT_AGENT = 'SUPPORT_AGENT',
  MANAGER = 'MANAGER',
  ACCOUNTANT = 'ACCOUNTANT',
  CUSTOMER_SUPPORT = 'CUSTOMER_SUPPORT',
  MARKETING = 'MARKETING',
  WAREHOUSE_MANAGER = 'WAREHOUSE_MANAGER',
  INVENTORY_MANAGER = 'INVENTORY_MANAGER',
  DELIVERY_MANAGER = 'DELIVERY_MANAGER',
  AREA_MANAGER = 'AREA_MANAGER',
  DELIVERY_STAFF = 'DELIVERY_STAFF',
  VENDOR_ADMIN = 'VENDOR_ADMIN',
  VENDOR_STAFF = 'VENDOR_STAFF',
  CUSTOMER = 'CUSTOMER',
  RESELLER = 'RESELLER',
  DELIVERY_MAN = 'DELIVERY_MAN',
  MP = 'MP',
  SUPERVISOR = 'SUPERVISOR',
  HIGHER_SUPERVISOR = 'HIGHER_SUPERVISOR'
}

/**
 * Normalizes any role string and maps deprecated legacy SUPER_ADMIN tokens/records
 * transparently to the unified ADMIN role during transition.
 */
export function normalizeRole(role?: string | null): string {
  if (!role) return UserRole.CUSTOMER;
  const upper = role.trim().toUpperCase();
  if (upper === 'SUPER_ADMIN' || upper === 'SUPERADMIN') {
    return UserRole.ADMIN;
  }
  return upper;
}

// User Account Statuses
export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  VERIFIED = 'VERIFIED',
  SUSPENDED = 'SUSPENDED',
  BLOCKED = 'BLOCKED',
  REJECTED = 'REJECTED',
  DEACTIVATED = 'DEACTIVATED'
}

// Product Lifecycle Statuses
export enum ProductStatus {
  DRAFT = 'DRAFT',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  OUT_OF_STOCK = 'OUT_OF_STOCK',
  ARCHIVED = 'ARCHIVED'
}

// Universal Order Statuses
export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  READY_FOR_DELIVERY = 'READY_FOR_DELIVERY',
  ASSIGNED = 'ASSIGNED',
  ACCEPTED = 'ACCEPTED',
  PICKED_UP = 'PICKED_UP',
  SHIPPED = 'SHIPPED',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  RETURN_REQUESTED = 'RETURN_REQUESTED',
  RETURNED = 'RETURNED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED'
}

// Universal Delivery Assignment Statuses
export enum DeliveryStatus {
  ASSIGNED = 'ASSIGNED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  PICKED_UP = 'PICKED_UP',
  IN_TRANSIT = 'IN_TRANSIT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
  RETURNED = 'RETURNED'
}

// Payment Statuses
export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED'
}

// Wallet Transaction Types
export enum TransactionType {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT'
}

// Universal Withdrawal Request Statuses
export enum WithdrawalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  REJECTED = 'REJECTED'
}

// Grouped Role Check Helpers
export const ADMIN_ROLES: string[] = [
  UserRole.ADMIN,
  UserRole.FINANCE_ADMIN,
  UserRole.OPERATIONS_MANAGER,
  UserRole.SUPPORT_AGENT,
  UserRole.MANAGER,
  UserRole.ACCOUNTANT,
  UserRole.CUSTOMER_SUPPORT,
  UserRole.MARKETING,
  UserRole.WAREHOUSE_MANAGER,
  UserRole.INVENTORY_MANAGER,
  UserRole.DELIVERY_MANAGER,
  UserRole.AREA_MANAGER
];

export const PLATFORM_GOVERNANCE_ROLES: string[] = [
  UserRole.ADMIN
];

export const SELLER_ROLES: string[] = [
  UserRole.VENDOR_ADMIN,
  UserRole.VENDOR_STAFF,
  'SELLER'
];

export const RESELLER_ROLES: string[] = [
  UserRole.RESELLER
];

export const DELIVERY_ROLES: string[] = [
  UserRole.DELIVERY_MAN,
  'DELIVERYMAN',
  'COURIER',
  UserRole.DELIVERY_MANAGER
];

/**
 * Least-privilege fallback permission map per administrative sub-role.
 * When DB RolePermission records are configured for a role, DB permissions take precedence.
 */
export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  [UserRole.ADMIN]: ['*'],
  [UserRole.FINANCE_ADMIN]: [
    'view:finance',
    'manage:finance',
    'view:reports',
    'manage:settlements',
    'view:orders',
    'view:vendors'
  ],
  [UserRole.ACCOUNTANT]: [
    'view:finance',
    'view:reports',
    'view:orders',
    'view:vendors'
  ],
  [UserRole.OPERATIONS_MANAGER]: [
    'view:users',
    'view:vendors',
    'approve:vendors',
    'manage:vendors',
    'view:products',
    'edit:products',
    'view:orders',
    'manage:orders',
    'manage:delivery',
    'view:inventory',
    'view:reports'
  ],
  [UserRole.MANAGER]: [
    'view:users',
    'view:vendors',
    'approve:vendors',
    'view:products',
    'edit:products',
    'view:orders',
    'manage:orders',
    'view:tickets',
    'manage:tickets',
    'view:reports'
  ],
  [UserRole.CUSTOMER_SUPPORT]: [
    'view:users',
    'view:orders',
    'view:tickets',
    'manage:tickets'
  ],
  [UserRole.SUPPORT_AGENT]: [
    'view:users',
    'view:orders',
    'view:tickets',
    'manage:tickets'
  ],
  [UserRole.MARKETING]: [
    'view:products',
    'manage:marketing',
    'view:reports'
  ],
  [UserRole.WAREHOUSE_MANAGER]: [
    'view:inventory',
    'manage:inventory',
    'transfer:stock',
    'view:orders',
    'manage:delivery'
  ],
  [UserRole.INVENTORY_MANAGER]: [
    'view:products',
    'edit:products',
    'view:inventory',
    'manage:inventory',
    'transfer:stock'
  ],
  [UserRole.DELIVERY_MANAGER]: [
    'view:orders',
    'manage:orders',
    'manage:delivery'
  ],
  [UserRole.AREA_MANAGER]: [
    'view:orders',
    'manage:delivery'
  ]
};
