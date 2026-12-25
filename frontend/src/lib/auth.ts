import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import {
  ADMIN_ROLES,
  AccountStatus,
  ROLE_DEFAULT_PERMISSIONS,
  UserRole,
  normalizeRole
} from '@/lib/constants/roles';
import { deleteCached, getCached, invalidateCachePrefix, setCached } from '@/lib/cache';

const AUTH_USER_CACHE_TTL_MS = 15_000; // 15s short-lived status cache (invalidated immediately on status/role mutations)
const ROLE_PERMS_CACHE_TTL_MS = 30_000; // 30s short-lived RBAC cache

export function invalidateAuthUserCache(userId?: string): void {
  if (userId) {
    deleteCached(`auth:user:${userId}`);
    invalidateCachePrefix(`auth:perms:${userId}:`);
  } else {
    invalidateCachePrefix('auth:');
  }
}

export function invalidateRolePermsCache(): void {
  invalidateCachePrefix('auth:role:');
  invalidateCachePrefix('auth:perms:');
}

const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production'
    ? ''
    : 'zibonbaba_local_dev_only_jwt_secret');

function getJwtSecret(): string {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return JWT_SECRET;
}

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  status?: string;
  fullName?: string;
}

export interface SellerContext {
  user: AuthUser;
  store: {
    id: string;
    name: string;
    isApproved: boolean;
    commissionRate: number;
    ownerId: string;
  } | null;
  isPending: boolean;
}

/**
 * Extracts, verifies, and validates the JWT token from incoming Request headers or cookies.
 * Also verifies account active status and normalizes legacy role strings.
 */
export async function getAuthUser(req?: Request): Promise<AuthUser | null> {
  let token: string | null = null;

  if (req) {
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    if (!token) {
      const cookieHeader = req.headers.get('cookie') || '';
      const match = cookieHeader.match(/zibonbaba_token=([^;]+)/);
      if (match) {
        token = decodeURIComponent(match[1]);
      }
    }
  }

  if (!token) {
    try {
      const cookieStore = await cookies();
      const cookieToken = cookieStore.get('zibonbaba_token')?.value;
      if (cookieToken) token = cookieToken;
    } catch (_) {}
  }

  if (!token) return null;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    if (decoded && decoded.id && decoded.email) {
      const cacheKey = `auth:user:${decoded.id}`;
      let dbUser = getCached<{ id: string; email: string; role: string; status: string }>(cacheKey);

      if (!dbUser) {
        // Check database to ensure user is not suspended or deleted
        const fetched = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: { id: true, email: true, role: true, status: true }
        });
        if (!fetched) return null;
        dbUser = fetched;
        setCached(cacheKey, dbUser, AUTH_USER_CACHE_TTL_MS);
      }

      const userStatus = dbUser.status ? dbUser.status.toUpperCase() : 'ACTIVE';
      if (
        userStatus === AccountStatus.SUSPENDED ||
        userStatus === AccountStatus.BLOCKED ||
        userStatus === AccountStatus.DEACTIVATED
      ) {
        return null; // Invalidate session for suspended or blocked users
      }

      return {
        id: dbUser.id,
        email: dbUser.email,
        role: normalizeRole(dbUser.role),
        status: userStatus
      };
    }
  } catch (err) {
    return null;
  }

  return null;
}

export const ALL_ADMIN_ROLES = ADMIN_ROLES;

/**
 * Resolves the effective permission keys for an authenticated user from DB RolePermission mappings,
 * falling back to ROLE_DEFAULT_PERMISSIONS when a role has no DB permission bindings yet.
 */
export async function getEffectivePermissions(userId: string, roleName: string): Promise<string[]> {
  const normalizedRole = normalizeRole(roleName);
  if (normalizedRole === UserRole.ADMIN) {
    return ['*'];
  }

  const cacheKey = `auth:perms:${userId}:${normalizedRole}`;
  const cached = getCached<string[]>(cacheKey);
  if (cached) return cached;

  try {
    const [roleRecord, userRoles] = await Promise.all([
      prisma.role.findUnique({
        where: { name: normalizedRole },
        include: { permissions: { include: { permission: { select: { key: true } } } } }
      }),
      prisma.userRole.findMany({
        where: { userId },
        include: {
          role: {
            include: { permissions: { include: { permission: { select: { key: true } } } } }
          }
        }
      })
    ]);

    const dbKeys = new Set<string>();
    if (roleRecord?.permissions) {
      for (const rp of roleRecord.permissions) {
        dbKeys.add(rp.permission.key);
      }
    }
    for (const ur of userRoles) {
      if (ur.role.name === UserRole.ADMIN) {
        setCached(cacheKey, ['*'], ROLE_PERMS_CACHE_TTL_MS);
        return ['*'];
      }
      for (const rp of ur.role.permissions) {
        dbKeys.add(rp.permission.key);
      }
    }

    if (dbKeys.size > 0) {
      const result = Array.from(dbKeys);
      setCached(cacheKey, result, ROLE_PERMS_CACHE_TTL_MS);
      return result;
    }
  } catch (err) {
    console.error('Permission lookup fallback:', err);
  }

  const fallback = ROLE_DEFAULT_PERMISSIONS[normalizedRole] || [];
  setCached(cacheKey, fallback, ROLE_PERMS_CACHE_TTL_MS);
  return fallback;
}

/**
 * Ensures the authenticated user has one of the allowed administrative roles.
 */
export async function requireAdminRole(
  req?: Request,
  allowedRoles: string[] = ADMIN_ROLES
): Promise<{ user: AuthUser | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return {
      user: null,
      error: 'Authentication required. Please log in to the admin portal.',
      status: 401
    };
  }

  const normalizedRole = normalizeRole(user.role);
  const normalizedAllowed = allowedRoles.map((r) => normalizeRole(r));

  if (!normalizedAllowed.includes(normalizedRole)) {
    return {
      user,
      error: `Access Denied. Role '${normalizedRole}' is not authorized for this administrative operation.`,
      status: 403
    };
  }

  return { user, error: null, status: 200 };
}

/**
 * Granular RBAC check for sensitive administrative operations.
 * Allows unified ADMIN role, or any admin sub-role explicitly granted `permissionKey`
 * in the database RolePermission table (or in `fallbackAllowedRoles` when using default policy).
 */
export async function requireAdminPermission(
  req: Request,
  permissionKey: string,
  fallbackAllowedRoles: string[] = [UserRole.ADMIN]
): Promise<{ user: AuthUser | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return {
      user: null,
      error: 'Authentication required. Please log in to the admin portal.',
      status: 401
    };
  }

  const normalizedRole = normalizeRole(user.role);
  if (!ADMIN_ROLES.includes(normalizedRole)) {
    return {
      user,
      error: `Access Denied. Role '${normalizedRole}' cannot access administrative endpoints.`,
      status: 403
    };
  }

  if (normalizedRole === UserRole.ADMIN) {
    return { user, error: null, status: 200 };
  }

  // Enforce role activation status in DB for non-ADMIN roles (cached 30s)
  try {
    const roleActiveKey = `auth:role:active:${normalizedRole}`;
    let isActive = getCached<boolean>(roleActiveKey);
    if (isActive === undefined) {
      const dbRole = await prisma.role.findUnique({
        where: { name: normalizedRole },
        select: { isActive: true }
      });
      isActive = dbRole ? dbRole.isActive !== false : true;
      setCached(roleActiveKey, isActive, ROLE_PERMS_CACHE_TTL_MS);
    }
    if (isActive === false) {
      return {
        user,
        error: `Access Denied. Role '${normalizedRole}' is currently deactivated.`,
        status: 403
      };
    }
  } catch (_) {}

  const perms = await getEffectivePermissions(user.id, normalizedRole);
  const normalizedFallback = fallbackAllowedRoles.map((r) => normalizeRole(r));

  if (perms.includes('*') || perms.includes(permissionKey) || normalizedFallback.includes(normalizedRole)) {
    return { user, error: null, status: 200 };
  }

  return {
    user,
    error: `Access Denied. Missing required permission '${permissionKey}' for role '${normalizedRole}'.`,
    status: 403
  };
}

/**
 * Ensures the authenticated user is a Seller (VENDOR_ADMIN or VENDOR_STAFF)
 * and retrieves their associated store context.
 */
export async function requireSeller(
  req?: Request
): Promise<{ context: SellerContext | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return {
      context: null,
      error: 'Authentication required. Please log in to the seller portal.',
      status: 401
    };
  }

  const normalizedRole = normalizeRole(user.role);
  const sellerRoles = ['VENDOR_ADMIN', 'SELLER', 'VENDOR_STAFF', 'ADMIN'];

  if (!sellerRoles.includes(normalizedRole)) {
    return {
      context: null,
      error: 'Access Denied. A seller account is required to access this resource.',
      status: 403
    };
  }

  // Find user's own store strictly by ownerId
  let store = await prisma.store.findFirst({
    where: { ownerId: user.id }
  });

  // If user is seller staff, find the store they belong to
  if (!store && normalizedRole === 'VENDOR_STAFF') {
    const staffMembership = await prisma.staffMember.findFirst({
      where: { userId: user.id, isActive: true },
      include: { seller: { include: { stores: true } } }
    });
    if (staffMembership?.seller?.stores?.[0]) {
      store = staffMembership.seller.stores[0];
    }
  }

  const isPending = store ? !store.isApproved : true;

  return {
    context: {
      user,
      store: store
        ? {
            id: store.id,
            name: store.name,
            isApproved: store.isApproved,
            commissionRate: store.commissionRate,
            ownerId: store.ownerId
          }
        : null,
      isPending
    },
    error: null,
    status: 200
  };
}

export interface ResellerContext {
  user: AuthUser;
  profile: any | null;
}

export interface DeliveryContext {
  user: AuthUser;
  profile: any | null;
}

/**
 * Ensures the authenticated user is a Reseller (or Admin).
 */
export async function requireReseller(
  req?: Request
): Promise<{ context: ResellerContext | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return {
      context: null,
      error: 'Authentication required. Please log in to the reseller portal.',
      status: 401
    };
  }

  const normalizedRole = normalizeRole(user.role);
  const resellerRoles = ['RESELLER', 'ADMIN'];

  if (!resellerRoles.includes(normalizedRole)) {
    return {
      context: null,
      error: 'Access Denied. A reseller account is required to access this resource.',
      status: 403
    };
  }

  let profile = await prisma.resellerProfile.findUnique({
    where: { userId: user.id }
  });

  if (!profile && normalizedRole === 'RESELLER') {
    profile = await prisma.resellerProfile.create({
      data: {
        userId: user.id,
        status: 'ACTIVE'
      }
    });
  }

  return {
    context: {
      user,
      profile
    },
    error: null,
    status: 200
  };
}

/**
 * Ensures the authenticated user is a Delivery Man / Courier (or Delivery Manager / Admin).
 */
export async function requireDeliveryMan(
  req?: Request
): Promise<{ context: DeliveryContext | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return {
      context: null,
      error: 'Authentication required. Please log in to the delivery partner portal.',
      status: 401
    };
  }

  const normalizedRole = normalizeRole(user.role);
  const deliveryRoles = ['DELIVERY_MAN', 'COURIER', 'DELIVERY_MANAGER', 'ADMIN'];

  if (!deliveryRoles.includes(normalizedRole)) {
    return {
      context: null,
      error: 'Access Denied. A delivery partner account is required to access this resource.',
      status: 403
    };
  }

  let profile = await prisma.deliveryProfile.findUnique({
    where: { userId: user.id }
  });

  if (!profile && (normalizedRole === 'DELIVERY_MAN' || normalizedRole === 'COURIER')) {
    profile = await prisma.deliveryProfile.create({
      data: {
        userId: user.id,
        status: 'APPROVED',
        availabilityStatus: 'OFFLINE'
      }
    });
  }

  return {
    context: {
      user,
      profile
    },
    error: null,
    status: 200
  };
}

/**
 * Ensures the authenticated user is logged in (Customer, Seller, Reseller, Delivery, or Admin).
 */
export async function requireCustomer(
  req?: Request
): Promise<{ user: AuthUser | null; error: string | null; status: number }> {
  const user = await getAuthUser(req);

  if (!user) {
    return { user: null, error: 'Authentication required. Please log in.', status: 401 };
  }

  return { user, error: null, status: 200 };
}

/**
 * Creates an immutable audit log entry in the database.
 */
export async function logAdminAction(
  userId: string | null,
  action: string,
  ipAddress: string | null = null
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        ipAddress
      }
    });
  } catch (err) {
    console.error('Audit Log Error:', err);
  }
}
