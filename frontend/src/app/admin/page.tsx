'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStore } from '@/store/useStore';
import { isNonCustomerRole } from '@/utils/roleRoutes';
import { normalizeRole } from '@/lib/constants/roles';

import AdminLayout from '@/components/admin/admin-layout';
import {
  AdminModule,
  DateRange,
  KPIStats,
  VendorItem,
  CustomerItem,
  ProductItem,
  CategoryItem,
  BrandItem,
  OrderItem,
  AdminUserItem,
  AuditLogItem
} from '@/components/admin/types';
import type { ChartBucket } from '@/components/admin/modules/dashboard-module';
import { Loader2 } from 'lucide-react';

const ModuleSkeleton = () => (
  <div className="space-y-4 animate-pulse p-2">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-28 rounded-2xl bg-white/70 border border-slate-200/70" />
      ))}
    </div>
    <div className="h-72 rounded-2xl bg-white/70 border border-slate-200/70" />
  </div>
);

// Route/Tab-Based Dynamic Imports — only the active admin module's JS is downloaded!
const DashboardModule = dynamic(() => import('@/components/admin/modules/dashboard-module'), {
  loading: () => <ModuleSkeleton />
});
const VendorModule = dynamic(() => import('@/components/admin/modules/vendor-module'), {
  loading: () => <ModuleSkeleton />
});
const CustomerModule = dynamic(() => import('@/components/admin/modules/customer-module'), {
  loading: () => <ModuleSkeleton />
});
const ResellerModule = dynamic(
  () => import('@/components/admin/modules/reseller-module').then((m) => m.ResellerModule),
  { loading: () => <ModuleSkeleton /> }
);
const DeliveryMenModule = dynamic(
  () => import('@/components/admin/modules/delivery-men-module').then((m) => m.DeliveryMenModule),
  { loading: () => <ModuleSkeleton /> }
);
const ProductModule = dynamic(() => import('@/components/admin/modules/product-module'), {
  loading: () => <ModuleSkeleton />
});
const ProductApprovalModule = dynamic(
  () => import('@/components/admin/modules/product-approval-module'),
  { loading: () => <ModuleSkeleton /> }
);
const CategoryModule = dynamic(() => import('@/components/admin/modules/category-module'), {
  loading: () => <ModuleSkeleton />
});
const BrandModule = dynamic(() => import('@/components/admin/modules/brand-module'), {
  loading: () => <ModuleSkeleton />
});
const OrderModule = dynamic(() => import('@/components/admin/modules/order-module'), {
  loading: () => <ModuleSkeleton />
});
const CommissionModule = dynamic(() => import('@/components/admin/modules/commission-module'), {
  loading: () => <ModuleSkeleton />
});
const PaymentModule = dynamic(() => import('@/components/admin/modules/payment-module'), {
  loading: () => <ModuleSkeleton />
});
const ReviewModule = dynamic(() => import('@/components/admin/modules/review-module'), {
  loading: () => <ModuleSkeleton />
});
const MarketingModule = dynamic(() => import('@/components/admin/modules/marketing-module'), {
  loading: () => <ModuleSkeleton />
});
const AdminUsersModule = dynamic(
  () => import('@/components/admin/modules/admin-users-module').then((m) => m.AdminUsersModule),
  { loading: () => <ModuleSkeleton /> }
);
const RBACModule = dynamic(
  () => import('@/components/admin/modules/rbac-module').then((m) => m.RBACModule),
  { loading: () => <ModuleSkeleton /> }
);
const ReportsModule = dynamic(
  () => import('@/components/admin/modules/reports-module').then((m) => m.ReportsModule),
  { loading: () => <ModuleSkeleton /> }
);
const AuditModule = dynamic(
  () => import('@/components/admin/modules/audit-module').then((m) => m.AuditModule),
  { loading: () => <ModuleSkeleton /> }
);
const SecurityModule = dynamic(
  () => import('@/components/admin/modules/security-module').then((m) => m.SecurityModule),
  { loading: () => <ModuleSkeleton /> }
);
const NotificationModule = dynamic(
  () => import('@/components/admin/modules/notification-module').then((m) => m.NotificationModule),
  { loading: () => <ModuleSkeleton /> }
);
const SettingsModule = dynamic(
  () => import('@/components/admin/modules/settings-module').then((m) => m.SettingsModule),
  { loading: () => <ModuleSkeleton /> }
);
const SupportModule = dynamic(
  () => import('@/components/admin/modules/support-module').then((m) => m.SupportModule),
  { loading: () => <ModuleSkeleton /> }
);
const CmsModule = dynamic(
  () => import('@/components/admin/modules/cms-module').then((m) => m.CmsModule),
  { loading: () => <ModuleSkeleton /> }
);

function AdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = (searchParams.get('tab') as AdminModule) || 'dashboard';

  const { token, isLoggedIn, role, username, logout } = useStore();

  const [activeModule, setActiveModule] = useState<AdminModule>(tabParam);
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState<{ name: string; email: string; role: string }>({
    name: username || 'Administrator',
    email: 'admin@zibonbaba.com',
    role: normalizeRole(role || 'ADMIN')
  });

  // Live Database State Entities
  const [platformOverview, setPlatformOverview] = useState<any>(null);
  const [chartSeries, setChartSeries] = useState<ChartBucket[]>([]);
  const [deliveryPerformance, setDeliveryPerformance] = useState<any>(null);
  const [vendors, setVendors] = useState<VendorItem[]>([]);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const handleSelectModule = useCallback(
    (mod: AdminModule) => {
      setActiveModule(mod);
      router.replace(`/admin?tab=${mod}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (tabParam && tabParam !== activeModule) {
      setActiveModule(tabParam);
    }
  }, [tabParam, activeModule]);

  // 1. Authentication Verification
  useEffect(() => {
    let localRole = role;
    let localToken = token;
    let localName = username;
    let localEmail = 'admin@zibonbaba.com';

    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('zibonbaba_token');
      const storedUser = localStorage.getItem('zibonbaba_user');
      if (storedToken) localToken = storedToken;
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          localRole = parsed.role || localRole;
          localName = parsed.profile?.fullName || parsed.fullName || parsed.username || localName;
          localEmail = parsed.email || localEmail;
        } catch (_) {}
      }
    }

    if (!localToken || !isNonCustomerRole(localRole)) {
      router.push('/admin/login');
      return;
    }

    setAdminUser({
      name: localName || 'Admin',
      email: localEmail,
      role: normalizeRole(localRole || 'ADMIN')
    });
    setAuthChecked(true);
  }, [isLoggedIn, role, token, username, router]);

  const getHeaders = useCallback(() => {
    const activeToken =
      token || (typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null);
    return {
      'Content-Type': 'application/json',
      ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {})
    };
  }, [token]);

  const loadedSectionsRef = useRef<Set<string>>(new Set());

  const getActiveToken = useCallback(() => {
    return token || (typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null);
  }, [token]);

  // 2a. Fetch Platform Overview Stats (independent of heavy module tables)
  const fetchStats = useCallback(async () => {
    const activeToken = getActiveToken();
    if (!activeToken) return;
    const headers = { Authorization: `Bearer ${activeToken}` };

    const statsParams = new URLSearchParams({ range: dateRange });
    if (dateRange === 'custom' && customDateFrom) statsParams.set('from', customDateFrom);
    if (dateRange === 'custom' && customDateTo) statsParams.set('to', customDateTo);

    try {
      const res = await fetch(`/api/admin/platform-stats?${statsParams.toString()}`, { headers });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.overview) {
        setPlatformOverview(data.overview);
        setChartSeries(data.chartSeries || []);
        setDeliveryPerformance(data.deliveryPerformance || null);
        setFetchError(null);
      } else {
        setFetchError(data?.error || 'Unable to load platform overview statistics.');
      }
    } catch {
      setFetchError('Network error communicating with platform statistics API.');
    }
  }, [getActiveToken, dateRange, customDateFrom, customDateTo]);

  // 2b. Tab-Scoped Lazy Module Data Loader (loads only what the active module needs)
  const fetchModuleData = useCallback(
    async (mod: AdminModule, force = false) => {
      const activeToken = getActiveToken();
      if (!activeToken) return;
      const headers = { Authorization: `Bearer ${activeToken}` };
      const loaded = loadedSectionsRef.current;

      const tasks: Promise<void>[] = [];

      const needPermissions = force || !loaded.has('permissions');
      const needSellers =
        ['dashboard', 'vendors', 'stores', 'commissions', 'reports'].includes(mod) &&
        (force || !loaded.has('sellers'));
      const needOrders =
        ['dashboard', 'orders', 'refunds', 'reports'].includes(mod) &&
        (force || !loaded.has('orders'));
      const needUsers =
        ['customers', 'admin-users', 'reports'].includes(mod) && (force || !loaded.has('users'));
      const needProducts =
        ['products', 'product-approval', 'reports'].includes(mod) &&
        (force || !loaded.has('products'));
      const needCategories =
        [
          'products',
          'categories',
          'brands',
          'commissions',
          'campaigns',
          'coupons',
          'flash-sales',
          'banners'
        ].includes(mod) && (force || !loaded.has('categories'));
      const needBrands = mod === 'brands' && (force || !loaded.has('brands'));
      const needLogs = mod === 'audit' && (force || !loaded.has('logs'));

      if (needPermissions) {
        tasks.push(
          fetch('/api/admin/me/permissions', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.permissions)) {
                setUserPermissions(data.permissions);
                loaded.add('permissions');
              }
            })
            .catch(() => {})
        );
      }

      if (needSellers) {
        tasks.push(
          fetch('/api/admin/sellers', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.sellers)) {
                const mappedVendors: VendorItem[] = data.sellers.map((s: any) => ({
                  id: s.id,
                  name: s.owner?.name || s.owner?.profile?.fullName || s.name,
                  storeName: s.name,
                  businessName: s.businessName || s.name,
                  ownerName: s.owner?.name || s.owner?.profile?.fullName || s.owner?.email || 'Store Owner',
                  email: s.owner?.email || 'N/A',
                  phone: s.owner?.phone || s.phone || 'N/A',
                  logo: s.logo || '',
                  location: s.location || 'Not specified',
                  completionPercent: s.completionPercent ?? 0,
                  verificationStatus: s.verificationStatus || (s.isApproved ? 'APPROVED' : 'PENDING_REVIEW'),
                  documentsCount: s.documentsCount ?? 0,
                  productsCount: s.productsCount ?? s._count?.products ?? 0,
                  ordersCount: s.ordersCount ?? s._count?.orders ?? 0,
                  revenue: s.grossSales ?? s.orders?.reduce((acc: number, curr: any) => acc + (curr.total || 0), 0) ?? 0,
                  rating: s.rating || 0,
                  commissionRate: parseFloat(String(s.commissionRate ?? '10')),
                  status: (s.verificationStatus || (s.isApproved ? 'APPROVED' : 'PENDING')) as any,
                  isApproved: !!s.isApproved,
                  createdAt: s.createdAt || ''
                }));
                setVendors(mappedVendors);
                loaded.add('sellers');
              }
            })
            .catch(() => {})
        );
      }

      if (needUsers) {
        tasks.push(
          fetch('/api/admin/users?limit=200', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.users)) {
                const allUsers = data.users;
                setCustomers(
                  allUsers
                    .filter((u: any) => u.role === 'CUSTOMER')
                    .map((u: any) => ({
                      id: u.id,
                      name: u.name || u.email?.split('@')[0] || 'Customer',
                      email: u.email,
                      phone: u.phone || 'N/A',
                      ordersCount: u.ordersCount || 0,
                      totalSpent: 0,
                      status: u.status === 'ACTIVE' ? 'ACTIVE' : 'DISABLED',
                      walletBalance: u.walletBalance || 0,
                      loyaltyPoints: u.loyaltyPoints || 0,
                      joinedDate: u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : ''
                    }))
                );
                setAdminUsers(
                  allUsers
                    .filter((u: any) => isNonCustomerRole(u.role))
                    .map((u: any) => ({
                      id: u.id,
                      name: u.name || u.email?.split('@')[0] || 'Administrator',
                      email: u.email,
                      phone: u.phone || 'N/A',
                      role: normalizeRole(u.role),
                      status: u.status || 'ACTIVE',
                      lastLogin: u.lastLoginAt || undefined,
                      createdAt: u.createdAt || ''
                    }))
                );
                loaded.add('users');
              }
            })
            .catch(() => {})
        );
      }

      if (needProducts) {
        tasks.push(
          fetch('/api/admin/products', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.products)) {
                setProducts(
                  data.products.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    sku: p.sku || `ZB-${p.id.slice(0, 6).toUpperCase()}`,
                    vendorName: p.vendorName || 'Verified Seller',
                    storeId: p.storeId,
                    categoryName: p.categoryName || 'General',
                    price: p.price || 0,
                    stock: p.stock || 0,
                    salesCount: p.salesCount || 0,
                    status: p.status || 'PENDING_APPROVAL',
                    image: p.image || '',
                    images: Array.isArray(p.images) ? p.images : p.image ? [p.image] : [],
                    gallery: Array.isArray(p.gallery) ? p.gallery : [],
                    imageCount: p.imageCount ?? (Array.isArray(p.gallery) ? p.gallery.length : p.image ? 1 : 0),
                    description: p.description || '',
                    createdAt: p.createdAt || '',
                    rejectionReason: p.rejectionReason
                  }))
                );
                loaded.add('products');
              }
            })
            .catch(() => {})
        );
      }

      if (needOrders) {
        tasks.push(
          fetch('/api/admin/orders', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.orders)) {
                setOrders(
                  data.orders.map((o: any) => ({
                    id: o.id,
                    memoNumber: o.memoNumber || null,
                    customerName: o.customer?.name || o.customer?.email || 'Guest Customer',
                    customerEmail: o.customer?.email || 'N/A',
                    customerPhone: o.customer?.phone || 'N/A',
                    shippingAddress: o.shippingAddress || 'Not provided',
                    storeName: o.store?.name || 'Zibonbaba',
                    itemsCount: o.items?.length || 0,
                    total: o.total || 0,
                    subTotal: o.subTotal || o.total || 0,
                    tax: o.tax || 0,
                    discount: o.discount || 0,
                    shippingFee: o.shippingFee || 0,
                    paymentMethod: o.paymentMethod || 'COD',
                    paymentStatus: o.paymentStatus || 'PENDING',
                    status: o.status || 'PENDING',
                    createdAt: o.createdAt || '',
                    itemsList: Array.isArray(o.items) ? o.items : []
                  }))
                );
                loaded.add('orders');
              }
            })
            .catch(() => {})
        );
      }

      if (needCategories) {
        tasks.push(
          fetch('/api/categories')
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.categories)) {
                setCategories(data.categories);
                loaded.add('categories');
              }
            })
            .catch(() => {})
        );
      }

      if (needBrands) {
        tasks.push(
          fetch('/api/brands')
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.brands)) {
                setBrands(
                  data.brands.map((b: any) => ({
                    id: b.id,
                    name: b.name,
                    slug: b.slug || b.id,
                    logo: b.logo || '',
                    description: b.description || '',
                    productCount: b.productCount || 0,
                    status: 'ACTIVE' as const
                  }))
                );
                loaded.add('brands');
              }
            })
            .catch(() => {})
        );
      }

      if (needLogs) {
        tasks.push(
          fetch('/api/admin/audit-logs', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (Array.isArray(data?.logs)) {
                setAuditLogs(data.logs);
                loaded.add('logs');
              }
            })
            .catch(() => {})
        );
      }

      if (tasks.length > 0) {
        setLoading(true);
        try {
          await Promise.allSettled(tasks);
        } finally {
          setLoading(false);
        }
      }
    },
    [getActiveToken]
  );

  // Explicit refresh helper after mutations or retry
  const fetchData = useCallback(async () => {
    await Promise.all([fetchStats(), fetchModuleData(activeModule, true)]);
  }, [fetchStats, fetchModuleData, activeModule]);

  // Re-fetch only stats when date range changes (no redundant sellers/orders/users/products fetches)
  useEffect(() => {
    if (authChecked) {
      fetchStats();
    }
  }, [authChecked, fetchStats]);

  // Lazily load only the active module's data
  useEffect(() => {
    if (authChecked) {
      fetchModuleData(activeModule, false);
    }
  }, [authChecked, activeModule, fetchModuleData]);

  // Single deduplicated sync listener
  useEffect(() => {
    const handleSync = () => {
      fetchStats();
      fetchModuleData(activeModule, true);
    };
    window.addEventListener('zibonbaba:sync', handleSync);
    return () => {
      window.removeEventListener('zibonbaba:sync', handleSync);
    };
  }, [fetchStats, fetchModuleData, activeModule]);

  // Genuine Database KPI Stats (Zero Fake Fallbacks)
  const kpiStats: KPIStats = {
    totalRevenue: platformOverview?.totalGmv ?? orders.reduce((sum, o) => sum + (o.total || 0), 0),
    revenueGrowth: 0,
    totalOrders: platformOverview?.totalOrders ?? orders.length,
    ordersGrowth: 0,
    totalUsers: platformOverview?.totalUsers ?? customers.length + adminUsers.length,
    totalCustomers: platformOverview?.totalCustomers ?? customers.length,
    newCustomers: 0,
    totalVendors: platformOverview?.totalStores ?? vendors.length,
    pendingVendors: platformOverview?.pendingStores ?? vendors.filter((v) => !v.isApproved).length,
    totalResellers: platformOverview?.totalResellers ?? 0,
    totalDeliveryMen: platformOverview?.totalDeliveryMen ?? 0,
    totalDeliveryRiders: platformOverview?.totalDeliveryRiders ?? 0,
    totalDeliveryManagers: platformOverview?.totalDeliveryManagers ?? 0,
    totalStaff: platformOverview?.totalStaff ?? adminUsers.length,
    totalProducts: platformOverview?.totalProducts ?? products.length,
    approvedProducts: platformOverview?.approvedProducts ?? 0,
    pendingProducts:
      platformOverview?.pendingProducts ?? products.filter((p) => p.status === 'PENDING_APPROVAL').length,
    lowStockProducts: platformOverview?.lowStockProducts ?? 0,
    openTickets: platformOverview?.openTickets ?? 0,
    refundRequestsCount: platformOverview?.refundRequestsCount ?? 0,
    pendingWithdrawals: platformOverview?.pendingWithdrawals ?? 0,
    pendingWithdrawalsAmount: platformOverview?.pendingWithdrawalsAmount ?? 0,
    pendingVerifications: platformOverview?.pendingVerifications ?? 0,
    platformCommission: platformOverview?.platformCommission ?? 0,
    sellerEarningsTotal: platformOverview?.sellerEarningsTotal ?? 0,
    resellerEarningsTotal: platformOverview?.resellerEarningsTotal ?? 0,
    deliveryPaymentsTotal: platformOverview?.deliveryPaymentsTotal ?? 0,
    commissionGrowth: 0,
    orderStatusCounts: {
      pending: platformOverview?.pendingOrders ?? orders.filter((o) => o.status === 'PENDING').length,
      confirmed: platformOverview?.confirmedOrders ?? orders.filter((o) => o.status === 'CONFIRMED').length,
      processing: platformOverview?.processingOrders ?? orders.filter((o) => o.status === 'PROCESSING').length,
      shipped: platformOverview?.shippedOrders ?? orders.filter((o) => o.status === 'SHIPPED').length,
      delivered: platformOverview?.deliveredOrders ?? orders.filter((o) => o.status === 'DELIVERED').length,
      cancelled:
        platformOverview?.cancelledOrders ??
        orders.filter((o) => o.status === 'CANCELLED' || o.status === 'RETURNED').length
    }
  };

  // --- REAL BACKEND ACTION HANDLERS ---
  const handleApproveVendor = async (vendorId: string) => {
    const res = await fetch(`/api/admin/sellers/${vendorId}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ isApproved: true })
    });
    if (res.ok) await fetchData();
  };

  const handleRejectVendor = async (vendorId: string, reason: string) => {
    const res = await fetch(`/api/admin/sellers/${vendorId}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ isApproved: false, rejectionReason: reason })
    });
    if (res.ok) await fetchData();
  };

  const handleToggleCustomerStatus = async (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ status: nextStatus })
    });
    if (res.ok) await fetchData();
  };

  const handleResetCustomerPassword = async (_id: string, email: string) => {
    await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
  };

  const handleUpdateProductStatus = async (
    productId: string,
    status: string,
    rejectionReason?: string,
    extra?: Partial<ProductItem>
  ) => {
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ id: productId, status, rejectionReason, ...extra })
    });
    if (res.ok) await fetchData();
  };

  const handleCreateProduct = async (data: any) => {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Failed to create product');
      return;
    }
    await fetchData();
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Delete this product from the catalog?')) return;
    const res = await fetch(`/api/admin/products?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (res.ok) await fetchData();
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    const res = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ orderId, status })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to transition order status.');
    }
    await fetchData();
  };

  const handleAddCategory = async (cat: Partial<CategoryItem>) => {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(cat)
    });
    if (res.ok) await fetchData();
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Delete this category?')) return;
    const res = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (res.ok) await fetchData();
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen zb-dashboard-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-700">
          <Loader2 className="w-8 h-8 animate-spin text-[#FFC107]" />
          <p className="text-xs font-semibold tracking-wider uppercase text-slate-500">
            Verifying Administrative Clearance...
          </p>
        </div>
      </div>
    );
  }

  return (
    <AdminLayout
      activeModule={activeModule}
      onSelectModule={handleSelectModule}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      customDateFrom={customDateFrom}
      customDateTo={customDateTo}
      onCustomDateChange={(f, t) => {
        setCustomDateFrom(f);
        setCustomDateTo(t);
      }}
      adminUser={adminUser}
      userPermissions={userPermissions}
      onLogout={() => {
        logout();
        router.push('/admin/login');
      }}
      pendingApprovalsCount={kpiStats.pendingVendors + kpiStats.pendingProducts}
      pendingOrdersCount={kpiStats.orderStatusCounts.pending}
      openTicketsCount={kpiStats.openTickets || 0}
    >
      {activeModule === 'dashboard' && (
        <DashboardModule
          stats={kpiStats}
          chartSeries={chartSeries}
          deliveryPerformance={deliveryPerformance}
          verifiedTransactionsCount={platformOverview?.verifiedTransactionsCount || 0}
          verifiedPaymentsTotal={platformOverview?.verifiedPaymentsTotal || 0}
          completedPayoutsAmount={platformOverview?.completedPayoutsAmount || 0}
          isLoading={loading}
          error={fetchError}
          onRetry={fetchData}
          recentOrders={orders}
          topVendors={vendors}
          onNavigate={(target) => handleSelectModule(target as AdminModule)}
          onUpdateOrderStatus={handleUpdateOrderStatus}
        />
      )}

      {(activeModule === 'vendors' || activeModule === 'stores') && (
        <VendorModule
          vendors={vendors}
          isLoading={loading}
          onApproveVendor={handleApproveVendor}
          onRejectVendor={handleRejectVendor}
          onSuspendVendor={async (id, reason) => handleRejectVendor(id, reason)}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'customers' && (
        <CustomerModule
          customers={customers}
          isLoading={loading}
          onToggleCustomerStatus={handleToggleCustomerStatus}
          onResetPassword={handleResetCustomerPassword}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'resellers' && <ResellerModule />}

      {activeModule === 'delivery-men' && <DeliveryMenModule />}

      {activeModule === 'products' && (
        <ProductModule
          products={products}
          categories={categories.map((c) => c.name)}
          isLoading={loading}
          onUpdateProduct={async (id, data) =>
            handleUpdateProductStatus(id, data.status || 'PUBLISHED', undefined, data)
          }
          onCreateProduct={handleCreateProduct}
          onDeleteProduct={handleDeleteProduct}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'product-approval' && (
        <ProductApprovalModule
          pendingProducts={products.filter((p) => p.status === 'PENDING_APPROVAL')}
          isLoading={loading}
          onApprove={async (id: string) => handleUpdateProductStatus(id, 'PUBLISHED')}
          onReject={async (id: string, reason: string) =>
            handleUpdateProductStatus(id, 'REJECTED', reason)
          }
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'categories' && (
        <CategoryModule
          categories={categories}
          isLoading={loading}
          onCreateCategory={handleAddCategory}
          onDeleteCategory={handleDeleteCategory}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'brands' && (
        <BrandModule
          brands={brands}
          categories={categories.map((c) => c.name)}
          isLoading={loading}
          onRefresh={fetchData}
        />
      )}

      {(activeModule === 'orders' || activeModule === 'refunds') && (
        <OrderModule
          orders={orders}
          isLoading={loading}
          initialStatusFilter={activeModule === 'refunds' ? 'RETURNED' : 'ALL'}
          onUpdateStatus={handleUpdateOrderStatus}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'commissions' && (
        <CommissionModule
          categories={categories}
          vendors={vendors}
          isLoading={loading}
          onRefresh={fetchData}
        />
      )}

      {activeModule === 'payments' && <PaymentModule onRefresh={fetchData} />}

      {activeModule === 'reviews' && <ReviewModule onRefresh={fetchData} />}

      {(activeModule === 'campaigns' ||
        activeModule === 'coupons' ||
        activeModule === 'flash-sales' ||
        activeModule === 'banners') && (
        <MarketingModule
          categories={categories.map((c) => c.name)}
          initialTab={
            activeModule === 'coupons'
              ? 'coupons'
              : activeModule === 'banners'
              ? 'banners'
              : 'campaigns'
          }
        />
      )}

      {activeModule === 'admin-users' && <AdminUsersModule adminUsers={adminUsers} />}

      {activeModule === 'roles' && <RBACModule />}

      {activeModule === 'reports' && (
        <ReportsModule
          orders={orders}
          vendors={vendors}
          customers={customers}
          products={products}
          platformCommission={kpiStats.platformCommission}
          sellerEarnings={kpiStats.sellerEarningsTotal || 0}
        />
      )}

      {activeModule === 'support' && <SupportModule onRefresh={fetchData} />}

      {activeModule === 'cms' && <CmsModule />}

      {activeModule === 'audit' && <AuditModule logs={auditLogs} />}

      {activeModule === 'security' && <SecurityModule />}

      {activeModule === 'notifications' && <NotificationModule />}

      {activeModule === 'settings' && <SettingsModule />}
    </AdminLayout>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen zb-dashboard-bg flex items-center justify-center text-slate-700">
          <Loader2 className="w-8 h-8 animate-spin text-[#FFC107]" />
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
