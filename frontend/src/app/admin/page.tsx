'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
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

// Admin Modules
import DashboardModule, { ChartBucket } from '@/components/admin/modules/dashboard-module';
import VendorModule from '@/components/admin/modules/vendor-module';
import CustomerModule from '@/components/admin/modules/customer-module';
import { ResellerModule } from '@/components/admin/modules/reseller-module';
import { DeliveryMenModule } from '@/components/admin/modules/delivery-men-module';
import ProductModule from '@/components/admin/modules/product-module';
import ProductApprovalModule from '@/components/admin/modules/product-approval-module';
import CategoryModule from '@/components/admin/modules/category-module';
import BrandModule from '@/components/admin/modules/brand-module';
import OrderModule from '@/components/admin/modules/order-module';
import CommissionModule from '@/components/admin/modules/commission-module';
import PaymentModule from '@/components/admin/modules/payment-module';
import ReviewModule from '@/components/admin/modules/review-module';
import MarketingModule from '@/components/admin/modules/marketing-module';
import { AdminUsersModule } from '@/components/admin/modules/admin-users-module';
import { RBACModule } from '@/components/admin/modules/rbac-module';
import { ReportsModule } from '@/components/admin/modules/reports-module';
import { AuditModule } from '@/components/admin/modules/audit-module';
import { SecurityModule } from '@/components/admin/modules/security-module';
import { NotificationModule } from '@/components/admin/modules/notification-module';
import { SettingsModule } from '@/components/admin/modules/settings-module';
import { SupportModule } from '@/components/admin/modules/support-module';
import { CmsModule } from '@/components/admin/modules/cms-module';

import { Loader2 } from 'lucide-react';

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

  // 2. Fetch Live Backend Data
  const fetchData = useCallback(async () => {
    const activeToken =
      token || (typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null);
    if (!activeToken) return;

    const headers = { Authorization: `Bearer ${activeToken}` };

    try {
      setLoading(true);
      setFetchError(null);

      const statsParams = new URLSearchParams({ range: dateRange });
      if (dateRange === 'custom' && customDateFrom) statsParams.set('from', customDateFrom);
      if (dateRange === 'custom' && customDateTo) statsParams.set('to', customDateTo);

      const [
        statsRes,
        permsRes,
        sellersRes,
        usersRes,
        productsRes,
        ordersRes,
        categoriesRes,
        brandsRes,
        logsRes
      ] = await Promise.allSettled([
        fetch(`/api/admin/platform-stats?${statsParams.toString()}`, { headers }).then(async (r) => ({
          ok: r.ok,
          data: await r.json().catch(() => null)
        })),
        fetch('/api/admin/me/permissions', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/sellers', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/users?limit=200', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/products', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/orders', { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/categories').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/brands').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/audit-logs', { headers }).then((r) => (r.ok ? r.json() : null))
      ]);

      if (permsRes.status === 'fulfilled' && Array.isArray(permsRes.value?.permissions)) {
        setUserPermissions(permsRes.value.permissions);
      }

      if (statsRes.status === 'fulfilled') {
        if (statsRes.value.ok && statsRes.value.data?.overview) {
          setPlatformOverview(statsRes.value.data.overview);
          setChartSeries(statsRes.value.data.chartSeries || []);
          setDeliveryPerformance(statsRes.value.data.deliveryPerformance || null);
        } else if (!statsRes.value.ok) {
          setFetchError(statsRes.value.data?.error || 'Unable to load platform overview statistics.');
        }
      } else {
        setFetchError('Network error communicating with platform statistics API.');
      }

      if (sellersRes.status === 'fulfilled' && Array.isArray(sellersRes.value?.sellers)) {
        const mappedVendors: VendorItem[] = sellersRes.value.sellers.map((s: any) => ({
          id: s.id,
          name: s.owner?.profile?.fullName || s.name,
          storeName: s.name,
          ownerName: s.owner?.profile?.fullName || s.owner?.email || 'Store Owner',
          email: s.owner?.email || 'N/A',
          phone: s.owner?.phone || s.phone || 'N/A',
          productsCount: s._count?.products || 0,
          ordersCount: s._count?.orders || 0,
          revenue: s.orders?.reduce((acc: number, curr: any) => acc + (curr.total || 0), 0) || 0,
          rating: s.rating || 0,
          commissionRate: parseFloat(String(s.commissionRate ?? '10')),
          status: s.isApproved ? 'APPROVED' : 'PENDING',
          isApproved: !!s.isApproved,
          createdAt: s.createdAt || ''
        }));
        setVendors(mappedVendors);
      }

      if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value?.users)) {
        const allUsers = usersRes.value.users;
        const custs: CustomerItem[] = allUsers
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
          }));
        setCustomers(custs);

        const staff: AdminUserItem[] = allUsers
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
          }));
        setAdminUsers(staff);
      }

      if (productsRes.status === 'fulfilled' && Array.isArray(productsRes.value?.products)) {
        const mappedProducts: ProductItem[] = productsRes.value.products.map((p: any) => ({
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
        }));
        setProducts(mappedProducts);
      }

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value?.orders)) {
        const mappedOrders: OrderItem[] = ordersRes.value.orders.map((o: any) => ({
          id: o.id,
          customerName: o.customer?.name || o.customer?.email || 'Guest Customer',
          customerEmail: o.customer?.email || 'N/A',
          customerPhone: o.customer?.phone || 'N/A',
          shippingAddress: o.shippingAddress || 'N/A',
          storeName: o.store?.name || 'Zibonbaba',
          itemsCount: o.items?.length || 0,
          total: o.total || 0,
          subTotal: o.subTotal || o.total || 0,
          shippingFee: o.shippingFee || 0,
          paymentMethod: o.paymentMethod || 'COD',
          paymentStatus: o.paymentStatus || 'PENDING',
          status: o.status || 'PENDING',
          createdAt: o.createdAt || ''
        }));
        setOrders(mappedOrders);
      }

      if (categoriesRes.status === 'fulfilled' && Array.isArray(categoriesRes.value?.categories)) {
        setCategories(categoriesRes.value.categories);
      }

      if (brandsRes.status === 'fulfilled' && Array.isArray(brandsRes.value?.brands)) {
        setBrands(
          brandsRes.value.brands.map((b: any) => ({
            id: b.id,
            name: b.name,
            slug: b.slug || b.id,
            logo: b.logo || '',
            description: b.description || '',
            productCount: b.productCount || 0,
            status: 'ACTIVE' as const
          }))
        );
      }

      if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value?.logs)) {
        setAuditLogs(logsRes.value.logs);
      }
    } catch (err: any) {
      console.error('Error fetching admin data:', err);
      setFetchError(err?.message || 'Unexpected error fetching admin data.');
    } finally {
      setLoading(false);
    }
  }, [token, dateRange, customDateFrom, customDateTo]);

  useEffect(() => {
    if (authChecked) {
      fetchData();
    }
  }, [authChecked, fetchData]);

  useEffect(() => {
    const handleSync = () => fetchData();
    window.addEventListener('zibonbaba:order-sync', handleSync);
    window.addEventListener('zibonbaba:product-sync', handleSync);
    window.addEventListener('zibonbaba:sync', handleSync);
    return () => {
      window.removeEventListener('zibonbaba:order-sync', handleSync);
      window.removeEventListener('zibonbaba:product-sync', handleSync);
      window.removeEventListener('zibonbaba:sync', handleSync);
    };
  }, [fetchData]);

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
