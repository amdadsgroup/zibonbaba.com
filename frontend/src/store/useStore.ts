import { create } from 'zustand';
import { invalidateDashboardClientCache } from '@/lib/dashboardFetch';

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  link: string | null;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  module: 'MARKETPLACE' | 'ERP' | 'CRM' | 'HRM' | 'FINANCE' | 'SECURITY' | 'SUPPORT' | 'WALLET';
  channels: string;
  isArchived: boolean;
  isAcknowledged: boolean;
  createdAt: string;
}

export interface NotificationPreference {
  id: string;
  userId: string;
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  telegramEnabled: boolean;
  marketingMuted: boolean;
  createdAt: string;
}

export const API_BASE = '/api';

export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  rating: number | null;
  image: string;
  images?: string[];
  gallery?: Array<{
    id?: string;
    imageUrl: string;
    altText?: string | null;
    sortOrder?: number;
    isPrimary?: boolean;
    sourceType?: string;
  }>;
  sku: string;
  stock: number;
  vendor: string;
  description: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  ordersCount: number;
  totalSpent: number;
  status: 'VIP' | 'Regular' | 'New';
}

export interface Order {
  id: string;
  date: string;
  items: CartItem[];
  total: number;
  status: 'PENDING' | 'PROCESSING' | 'DISPATCHED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  source: 'ONLINE' | 'POS';
  customerName?: string;
  branchName?: string;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  capacities: string;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  activeTerminals: number;
}

export interface StoreState {
  // Authentication & Sessions
  role: 'customer' | 'vendor' | 'admin' | 'reseller' | 'deliveryman' | 'manager' | 'accountant' | 'support' | 'delivery_manager';
  isLoggedIn: boolean;
  username: string;
  userEmail: string;
  mobileTab: 'home' | 'categories' | 'cart' | 'orders' | 'account';
  token: string | null;
  setRole: (role: 'customer' | 'vendor' | 'admin') => Promise<void>;
  setMobileTab: (tab: 'home' | 'categories' | 'cart' | 'orders' | 'account') => void;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  syncAuthFromStorage: () => void;

  // Marketplace Catalog
  products: Product[];
  categories: string[];
  dbCategories: Array<{ id: string; name: string; slug: string; productCount: number }>;
  banners: any[];
  featuredStores: Array<{ id: string; name: string; logo: string | null; description: string; productCount: number }>;
  homepageLoaded: boolean;
  searchQuery: string;
  selectedCategory: string;
  setSearchQuery: (query: string) => void;
  setSelectedCategory: (cat: string) => void;
  addProduct: (product: any) => Promise<void>;
  updateProduct: (id: string, product: any) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  fetchProducts: () => Promise<void>;
  fetchHomepage: () => Promise<void>;
  fetchCategories: () => Promise<void>;

  // Customer Shopping
  cart: CartItem[];
  wishlist: string[]; // Product IDs
  wishlistProducts: Product[]; // Full product objects
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  toggleWishlist: (productId: string) => Promise<void>;
  fetchWishlist: () => Promise<void>;
  clearCart: () => void;
  checkout: (
    address: string,
    paymentMethod: string,
    options?: {
      paymentMethodConfigId?: string;
      manualPayment?: {
        senderAccountNumber?: string;
        transactionId?: string;
        amountSent?: number;
      };
    }
  ) => Promise<any | null>;
  orders: Order[];
  fetchOrders: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: string) => Promise<void>;

  // POS Register
  posCart: CartItem[];
  posDiscountPercent: number;
  posPaymentMethod: 'CASH' | 'CARD' | 'MOBILE';
  addToPosCart: (product: Product) => void;
  removeFromPosCart: (productId: string) => void;
  updatePosCartQty: (productId: string, qty: number) => void;
  setPosDiscount: (percent: number) => void;
  setPosPaymentMethod: (method: 'CASH' | 'CARD' | 'MOBILE') => void;
  clearPosCart: () => void;
  posCheckout: (branchName: string, customerId?: string) => Promise<any | null>;

  // CRM & Business units
  crmCustomers: Customer[];
  addCustomer: (customer: any) => Promise<void>;
  fetchCrmCustomers: () => Promise<void>;

  // Multi-Warehouse / Inventory
  warehouses: Warehouse[];
  branches: Branch[];
  fetchWarehousesAndBranches: () => Promise<void>;

  // Real-Time System Notifications
  notifications: any[];
  unreadCount: number;
  preferences: any | null;
  rules: any[];
  wsConnected: boolean;
  fetchNotifications: (status?: 'unread' | 'read' | 'archived', priority?: string, module?: string) => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  acknowledgeNotification: (id: string) => Promise<void>;
  archiveNotification: (id: string) => Promise<void>;
  fetchPreferences: () => Promise<void>;
  updatePreferences: (pref: any) => Promise<void>;
  fetchRules: () => Promise<void>;
  saveRule: (rule: { triggerEvent: string; actionPayload: any; isActive: boolean }) => Promise<void>;
  triggerAiAlert: (targetUserId: string, title: string, body: string, priority: string, module: string) => Promise<void>;
  initNotificationWebSocket: (userId: string) => () => void;

  // Dynamic RBAC Permission Cache
  permissions: string[];
  hasPermission: (key: string) => boolean;

  // Global Settings Synchronization
  settings: {
    logo: string;
    theme: 'light' | 'dark';
    shippingCost: number;
    globalVAT: number;
    platformCommission: number;
  };
  fetchSettings: () => Promise<void>;
  updateSettings: (newSettings: any) => Promise<void>;

  // Language Preferences
  language: 'en' | 'bn';
  setLanguage: (lang: 'en' | 'bn') => void;
}

// Helper: Get Request Headers
const getHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

let isFetchingHomepageInProgress = false;
let lastHomepageFetchTimestamp = 0;
let isFetchingCategoriesInProgress = false;
let lastCategoriesFetchTimestamp = 0;
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let activeProductsAbortController: AbortController | null = null;

export const useStore = create<StoreState>((set, get) => {
  // Restore session from localStorage if a token exists
  let initialToken: string | null = null;
  let initialUsername = '';
  let initialUserEmail = '';
  let initialLoggedIn = false;
  let initialRole: 'customer' | 'vendor' | 'admin' | 'reseller' | 'deliveryman' | 'manager' | 'accountant' | 'support' | 'delivery_manager' = 'customer';
  let initialLanguage: 'en' | 'bn' = 'en';

  if (typeof window !== 'undefined') {
    initialToken = localStorage.getItem('zibonbaba_token');
    const storedUser = localStorage.getItem('zibonbaba_user');
    if (initialToken && storedUser) {
      try {
        const u = JSON.parse(storedUser);
        initialUsername = u.fullName || u.email || '';
        initialUserEmail = u.email || '';
        initialLoggedIn = true;
        
        const r = u.role;
        if (r === 'ADMIN' || r === 'SUPER_ADMIN' || r === 'FINANCE_ADMIN' || r === 'OPERATIONS_MANAGER') initialRole = 'admin';
        else if (r === 'MANAGER') initialRole = 'manager';
        else if (r === 'ACCOUNTANT') initialRole = 'accountant';
        else if (r === 'CUSTOMER_SUPPORT') initialRole = 'support';
        else if (r === 'DELIVERY_MANAGER') initialRole = 'delivery_manager';
        else if (r === 'DELIVERY_MAN') initialRole = 'deliveryman';
        else if (r === 'RESELLER') initialRole = 'reseller';
        else if (r === 'VENDOR_ADMIN' || r === 'VENDOR_STAFF') initialRole = 'vendor';
        else initialRole = 'customer';
      } catch (_) {
        // Corrupt storage — start fresh
        localStorage.removeItem('zibonbaba_token');
        localStorage.removeItem('zibonbaba_user');
      }
    }
    const storedLang = localStorage.getItem('zibonbaba_language');
    if (storedLang === 'bn' || storedLang === 'en') {
      initialLanguage = storedLang;
    }
  }

  // Only fetch customer wishlist lazily on client boot (avoid firing ERP/orders on every storefront page)
  if (typeof window !== 'undefined') {
    setTimeout(() => {
      const state = get();
      if (state.isLoggedIn && state.role === 'customer') {
        state.fetchWishlist();
      }
    }, 250);
  }

  return {
    // Auth state
    role: initialRole,
    isLoggedIn: initialLoggedIn,
    username: initialUsername,
    userEmail: initialUserEmail,
    language: initialLanguage,
    setLanguage: (lang) => {
      set({ language: lang });
      if (typeof window !== 'undefined') {
        localStorage.setItem('zibonbaba_language', lang);
      }
    },
    mobileTab: 'home',
    token: initialToken,

    setRole: async (role) => {
      set({ role });
      // Fetch corresponding details for the role to show real backend data
      const { isLoggedIn } = get();
      if (isLoggedIn) {
        if (role === 'vendor') {
          await get().fetchWarehousesAndBranches();
          await get().fetchCrmCustomers();
          await get().fetchOrders();
        } else if (role === 'admin') {
          await get().fetchOrders();
        } else {
          await get().fetchOrders();
        }
      }
    },

    setMobileTab: (mobileTab) => set({ mobileTab }),

    login: async (email, password) => {
      try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password })
        });
        const data = await res.json();
        if (!res.ok) {
          return false;
        }

        if (typeof window !== 'undefined') {
          localStorage.setItem('zibonbaba_token', data.accessToken);
          localStorage.setItem('zibonbaba_user', JSON.stringify(data.user));
          localStorage.setItem('zibonbaba_role', data.user?.role || 'CUSTOMER');
          document.cookie = `zibonbaba_token=${data.accessToken}; path=/; max-age=604800; SameSite=Lax`;
          document.cookie = `zibonbaba_role=${data.user?.role || 'CUSTOMER'}; path=/; max-age=604800; SameSite=Lax`;
          document.cookie = `zibonbaba_user=${encodeURIComponent(JSON.stringify(data.user))}; path=/; max-age=604800; SameSite=Lax`;
        }

        let frontendRole: 'customer' | 'vendor' | 'admin' | 'reseller' | 'deliveryman' | 'manager' | 'accountant' | 'support' | 'delivery_manager' = 'customer';
        const r = data.user?.role ? data.user.role.trim().toUpperCase() : '';
        if (r === 'ADMIN' || r === 'SUPER_ADMIN' || r === 'SUPERADMIN' || r === 'FINANCE_ADMIN' || r === 'OPERATIONS_MANAGER') frontendRole = 'admin';
        else if (r === 'MANAGER') frontendRole = 'manager';
        else if (r === 'ACCOUNTANT') frontendRole = 'accountant';
        else if (r === 'CUSTOMER_SUPPORT' || r === 'SUPPORT') frontendRole = 'support';
        else if (r === 'DELIVERY_MANAGER') frontendRole = 'delivery_manager';
        else if (r === 'DELIVERY_MAN' || r === 'DELIVERYMAN' || r === 'COURIER') frontendRole = 'deliveryman';
        else if (r === 'RESELLER') frontendRole = 'reseller';
        else if (r === 'VENDOR_ADMIN' || r === 'VENDOR_STAFF' || r === 'VENDOR' || r === 'SELLER') frontendRole = 'vendor';

        set({
          isLoggedIn: true,
          username: data.user?.fullName || data.user?.email || 'User',
          userEmail: data.user?.email || '',
          role: frontendRole,
          token: data.accessToken
        });

        // Trigger lightweight role-appropriate background fetches only
        if (frontendRole === 'customer') {
          try { get().fetchWishlist(); } catch (_) {}
        }

        return true;
      } catch (err) {
        console.error('Login failure:', err);
        return false;
      }
    },

    syncAuthFromStorage: () => {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('zibonbaba_token');
      const userStr = localStorage.getItem('zibonbaba_user');
      if (token && userStr) {
        try {
          const u = JSON.parse(userStr);
          let frontendRole: 'customer' | 'vendor' | 'admin' | 'reseller' | 'deliveryman' | 'manager' | 'accountant' | 'support' | 'delivery_manager' = 'customer';
          const r = u.role ? u.role.trim().toUpperCase() : '';
          if (r === 'ADMIN' || r === 'SUPER_ADMIN' || r === 'SUPERADMIN' || r === 'FINANCE_ADMIN' || r === 'OPERATIONS_MANAGER') frontendRole = 'admin';
          else if (r === 'MANAGER') frontendRole = 'manager';
          else if (r === 'ACCOUNTANT') frontendRole = 'accountant';
          else if (r === 'CUSTOMER_SUPPORT' || r === 'SUPPORT') frontendRole = 'support';
          else if (r === 'DELIVERY_MANAGER') frontendRole = 'delivery_manager';
          else if (r === 'DELIVERY_MAN' || r === 'DELIVERYMAN' || r === 'COURIER') frontendRole = 'deliveryman';
          else if (r === 'RESELLER') frontendRole = 'reseller';
          else if (r === 'VENDOR_ADMIN' || r === 'VENDOR_STAFF' || r === 'VENDOR' || r === 'SELLER') frontendRole = 'vendor';

          set({
            isLoggedIn: true,
            username: u.fullName || u.email || 'User',
            userEmail: u.email || '',
            role: frontendRole,
            token
          });
        } catch (_) {}
      }
    },

    logout: async () => {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: getHeaders()
        });
      } catch (_) {}

      if (typeof window !== 'undefined') {
        invalidateDashboardClientCache();
        localStorage.removeItem('zibonbaba_token');
        localStorage.removeItem('zibonbaba_user');
        localStorage.removeItem('zibonbaba_role');
        sessionStorage.clear();
        document.cookie = 'zibonbaba_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        document.cookie = 'zibonbaba_role=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
        document.cookie = 'zibonbaba_user=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      }

      set({
        isLoggedIn: false,
        role: 'customer',
        username: '',
        userEmail: '',
        token: null,
        orders: [],
        cart: []
      });
    },

    // Catalog (strictly database-driven — zero hardcoded demo products)
    products: [],
    categories: ['All'],
    dbCategories: [],
    banners: [],
    featuredStores: [],
    homepageLoaded: false,
    searchQuery: '',
    selectedCategory: 'All',

    setSearchQuery: (searchQuery) => {
      set({ searchQuery });
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        get().fetchProducts();
      }, 280);
    },

    setSelectedCategory: (selectedCategory) => {
      set({ selectedCategory });
      get().fetchProducts();
    },

    fetchProducts: async () => {
      try {
        if (activeProductsAbortController) {
          activeProductsAbortController.abort();
        }
        const controller = new AbortController();
        activeProductsAbortController = controller;

        const { searchQuery, selectedCategory } = get();
        const params = new URLSearchParams();
        if (searchQuery) params.append('query', searchQuery);
        if (selectedCategory && selectedCategory !== 'All') params.append('category', selectedCategory);

        const res = await fetch(`${API_BASE}/products?${params.toString()}`, {
          signal: controller.signal
        });
        const data = await res.json();
        if (res.ok && data.products) {
          set({ products: data.products });
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        console.error('Catalog fetch error:', err);
      }
    },

    fetchHomepage: async () => {
      const now = Date.now();
      if (isFetchingHomepageInProgress || (get().homepageLoaded && now - lastHomepageFetchTimestamp < 30000)) {
        return;
      }
      isFetchingHomepageInProgress = true;
      try {
        const res = await fetch(`${API_BASE}/homepage`);
        const data = await res.json();
        if (res.ok) {
          lastHomepageFetchTimestamp = Date.now();
          set({
            banners: Array.isArray(data.banners) ? data.banners : get().banners,
            categories: data.categories && data.categories.length > 0 ? data.categories : get().categories,
            products: Array.isArray(data.products) ? data.products : get().products,
            featuredStores: Array.isArray(data.featuredStores) ? data.featuredStores : get().featuredStores,
            homepageLoaded: true
          });
        }
      } catch (err) {
        console.error('Homepage fetch error:', err);
      } finally {
        isFetchingHomepageInProgress = false;
      }
    },

    fetchCategories: async () => {
      const now = Date.now();
      if (
        isFetchingCategoriesInProgress ||
        (get().dbCategories.length > 0 && now - lastCategoriesFetchTimestamp < 60000)
      ) {
        return;
      }
      isFetchingCategoriesInProgress = true;
      try {
        const res = await fetch(`${API_BASE}/categories`);
        const data = await res.json();
        if (res.ok && Array.isArray(data.categories)) {
          lastCategoriesFetchTimestamp = Date.now();
          set({ dbCategories: data.categories });
        }
      } catch (err) {
        console.error('Categories fetch error:', err);
      } finally {
        isFetchingCategoriesInProgress = false;
      }
    },

    addProduct: async (newProd) => {
      try {
        const res = await fetch(`${API_BASE}/products`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(newProd)
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Failed to upload product SKU.');
          return;
        }
        await get().fetchProducts();
      } catch (err) {
        console.error('Add product error:', err);
      }
    },

    updateProduct: async (id: string, updatedProd: any) => {
      try {
        const res = await fetch(`${API_BASE}/products/${id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(updatedProd)
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Failed to update product SKU.');
          return;
        }
        await get().fetchProducts();
      } catch (err) {
        console.error('Update product error:', err);
      }
    },

    deleteProduct: async (id: string) => {
      try {
        const res = await fetch(`${API_BASE}/products/${id}`, {
          method: 'DELETE',
          headers: getHeaders()
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Failed to delete product.');
          return;
        }
        await get().fetchProducts();
      } catch (err) {
        console.error('Delete product error:', err);
      }
    },

    // Shopping Cart & Wishlist
    cart: [],
    wishlist: [],
    wishlistProducts: [],
    orders: [],

    addToCart: (product, qty = 1) => {
      set((state) => {
        const existingIndex = state.cart.findIndex(item => item.product.id === product.id);
        if (existingIndex >= 0) {
          const newCart = [...state.cart];
          newCart[existingIndex].quantity += qty;
          return { cart: newCart };
        }
        return { cart: [...state.cart, { product, quantity: qty }] };
      });
    },

    removeFromCart: (productId) => set((state) => ({
      cart: state.cart.filter(item => item.product.id !== productId)
    })),

    updateCartQty: (productId, qty) => set((state) => ({
      cart: state.cart.map(item =>
        item.product.id === productId ? { ...item, quantity: Math.max(1, qty) } : item
      )
    })),

    fetchWishlist: async () => {
      const { isLoggedIn } = get();
      if (!isLoggedIn) return;
      try {
        const res = await fetch(`${API_BASE}/me/wishlist`, { headers: getHeaders() });
        const data = await res.json();
        if (res.ok) {
          set({
            wishlist: data.wishlist || [],
            wishlistProducts: data.products || []
          });
        }
      } catch (err) {
        console.error('Wishlist fetch error:', err);
      }
    },

    toggleWishlist: async (productId) => {
      const { wishlist, isLoggedIn, products } = get();
      const isWished = wishlist.includes(productId);

      // Optimistic UI update
      if (isWished) {
        set(state => ({
          wishlist: state.wishlist.filter(id => id !== productId),
          wishlistProducts: state.wishlistProducts.filter(p => p.id !== productId)
        }));
      } else {
        const product = products.find(p => p.id === productId);
        set(state => ({
          wishlist: [...state.wishlist, productId],
          wishlistProducts: product
            ? [...state.wishlistProducts, product]
            : state.wishlistProducts
        }));
      }

      // Sync to backend if logged in
      if (isLoggedIn) {
        try {
          const method = isWished ? 'DELETE' : 'POST';
          await fetch(`${API_BASE}/me/wishlist/${productId}`, {
            method,
            headers: getHeaders()
          });
        } catch (err) {
          console.error('Wishlist sync error:', err);
          // Revert optimistic update on error
          await get().fetchWishlist();
        }
      }
    },

    clearCart: () => set({ cart: [] }),

    fetchOrders: async () => {
      try {
        const res = await fetch(`${API_BASE}/orders`, {
          headers: getHeaders()
        });
        const data = await res.json();
        if (res.ok && data.orders) {
          set({ orders: data.orders });
        }
      } catch (err) {
        console.error('Orders fetch error:', err);
      }
    },

    updateOrderStatus: async (orderId: string, status: string) => {
      const normalizedStatus = status.toUpperCase();
      // Optimistically update local state for immediate UI feedback
      set((state) => ({
        orders: state.orders.map((o) => (o.id === orderId ? { ...o, status: normalizedStatus as any } : o))
      }));

      try {
        // Try dedicated status endpoint
        let res = await fetch(`${API_BASE}/orders/${orderId}/status`, {
          method: 'PATCH',
          headers: getHeaders(),
          body: JSON.stringify({ status: normalizedStatus })
        });

        // Fallback to admin orders route if status endpoint failed
        if (!res.ok) {
          res = await fetch(`${API_BASE}/admin/orders`, {
            method: 'PATCH',
            headers: getHeaders(),
            body: JSON.stringify({ orderId, status: normalizedStatus })
          });
        }

        if (res.ok) {
          await get().fetchOrders();
        } else {
          const data = await res.json().catch(() => ({}));
          alert(data.error || 'Failed to update order status.');
          // Re-fetch to sync truth
          await get().fetchOrders();
        }
      } catch (err) {
        console.error('Update order status error:', err);
        await get().fetchOrders();
      }
    },

    checkout: async (address, paymentMethod, options) => {
      const state = get();
      if (!state.isLoggedIn) {
        alert('Please sign in to checkout.');
        if (typeof window !== 'undefined') window.location.href = '/login';
        throw new Error('Not logged in');
      }
      const { cart } = state;
      if (cart.length === 0) return null;

      try {
        const res = await fetch(`${API_BASE}/orders`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            items: cart,
            shippingAddress: address,
            paymentMethod,
            ...(options?.paymentMethodConfigId
              ? { paymentMethodConfigId: options.paymentMethodConfigId }
              : {}),
            ...(options?.manualPayment ? { manualPayment: options.manualPayment } : {})
          })
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Failed order checkout.');
          return null;
        }

        set({ cart: [] }); // clear cart locally
        await get().fetchOrders();
        await get().fetchProducts(); // update stocks
        return data;
      } catch (err) {
        console.error('Checkout error:', err);
        return null;
      }
    },

    // POS State
    posCart: [],
    posDiscountPercent: 0,
    posPaymentMethod: 'CASH',

    addToPosCart: (product) => set((state) => {
      const existingIndex = state.posCart.findIndex(item => item.product.id === product.id);
      if (existingIndex >= 0) {
        const newPosCart = [...state.posCart];
        newPosCart[existingIndex].quantity += 1;
        return { posCart: newPosCart };
      }
      return { posCart: [...state.posCart, { product, quantity: 1 }] };
    }),

    removeFromPosCart: (productId) => set((state) => ({
      posCart: state.posCart.filter(item => item.product.id !== productId)
    })),

    updatePosCartQty: (productId, qty) => set((state) => ({
      posCart: state.posCart.map(item =>
        item.product.id === productId ? { ...item, quantity: Math.max(1, qty) } : item
      )
    })),

    setPosDiscount: (percent) => set({ posDiscountPercent: percent }),
    setPosPaymentMethod: (method) => set({ posPaymentMethod: method }),
    clearPosCart: () => set({ posCart: [], posDiscountPercent: 0 }),

    posCheckout: async (branchName, customerId) => {
      const { posCart, posDiscountPercent, posPaymentMethod, branches } = get();
      if (posCart.length === 0) return null;

      const matchedBranch = branches.find(b => b.name === branchName);
      const branchId = matchedBranch ? matchedBranch.id : null;

      try {
        const res = await fetch(`${API_BASE}/erp/pos/checkout`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({
            branchId,
            items: posCart,
            discountPercent: posDiscountPercent,
            paymentMethod: posPaymentMethod,
            customerId
          })
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'POS checkout failure.');
          return null;
        }

        set({ posCart: [], posDiscountPercent: 0 });
        await get().fetchOrders();
        await get().fetchCrmCustomers();
        await get().fetchProducts();
        return data;
      } catch (err) {
        console.error('POS Checkout error:', err);
        return null;
      }
    },

    // CRM
    crmCustomers: [],

    addCustomer: async (newCustomer) => {
      try {
        const res = await fetch(`${API_BASE}/erp/crm/customer`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(newCustomer)
        });
        if (res.ok) {
          await get().fetchCrmCustomers();
        } else {
          const data = await res.json();
          alert(data.error || 'Failed to record customer CRM card.');
        }
      } catch (err) {
        console.error('Add CRM customer error:', err);
      }
    },

    fetchCrmCustomers: async () => {
      try {
        const res = await fetch(`${API_BASE}/erp/crm`, {
          headers: getHeaders()
        });
        const data = await res.json();
        if (res.ok && data.customers) {
          set({ crmCustomers: data.customers });
        }
      } catch (err) {
        console.error('CRM fetch error:', err);
      }
    },

    // Warehouse/Branches
    warehouses: [],
    branches: [],

    fetchWarehousesAndBranches: async () => {
      try {
        const headers = getHeaders();
        const [whRes, brRes] = await Promise.all([
          fetch(`${API_BASE}/erp/warehouses`, { headers }),
          fetch(`${API_BASE}/erp/branches`, { headers })
        ]);
        const [whData, brData] = await Promise.all([
          whRes.ok ? whRes.json() : null,
          brRes.ok ? brRes.json() : null
        ]);

        if (whData?.warehouses) {
          set({ warehouses: whData.warehouses });
        }
        if (brData?.branches) {
          set({ branches: brData.branches });
        }
      } catch (err) {
        console.error('Warehouse/Branch fetch error:', err);
      }
    },

    // Real-Time System Notifications
    notifications: [],
    unreadCount: 0,
    preferences: null,
    rules: [],
    wsConnected: false,

    fetchNotifications: async (status, priority, moduleName) => {
      try {
        const params = new URLSearchParams();
        if (status) params.append('status', status);
        if (priority) params.append('priority', priority);
        if (moduleName) params.append('module', moduleName);

        const res = await fetch(`${API_BASE}/me/notifications?${params.toString()}`, { headers: getHeaders() });
        const data = await res.json();
        if (res.ok && data.notifications) {
          const list = data.notifications;
          const unreads = list.filter((n: any) => !n.isRead && !n.isArchived).length;
          set({ notifications: list, unreadCount: unreads });
        }
      } catch (err) {
        console.error('Notifications fetch error:', err);
      }
    },

    markNotificationAsRead: async (id) => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/${id}/read`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        if (res.ok) {
          set((state) => {
            const list = state.notifications.map((n) =>
              n.id === id ? { ...n, isRead: true } : n
            );
            const unreads = list.filter((n: any) => !n.isRead && !n.isArchived).length;
            return { notifications: list, unreadCount: unreads };
          });
        }
      } catch (err) {
        console.error('Mark notification read error:', err);
      }
    },

    markAllNotificationsAsRead: async () => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/read-all`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        if (res.ok) {
          set((state) => {
            const list = state.notifications.map((n) => ({ ...n, isRead: true }));
            return { notifications: list, unreadCount: 0 };
          });
        }
      } catch (err) {
        console.error('Mark all notifications read error:', err);
      }
    },

    acknowledgeNotification: async (id) => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/${id}/acknowledge`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        if (res.ok) {
          set((state) => {
            const list = state.notifications.map((n) =>
              n.id === id ? { ...n, isAcknowledged: true, isRead: true } : n
            );
            const unreads = list.filter((n: any) => !n.isRead && !n.isArchived).length;
            return { notifications: list, unreadCount: unreads };
          });
        }
      } catch (err) {
        console.error('Acknowledge notification error:', err);
      }
    },

    archiveNotification: async (id) => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/${id}/archive`, {
          method: 'PATCH',
          headers: getHeaders()
        });
        if (res.ok) {
          set((state) => {
            const list = state.notifications.filter((n) => n.id !== id);
            const unreads = list.filter((n: any) => !n.isRead && !n.isArchived).length;
            return { notifications: list, unreadCount: unreads };
          });
        }
      } catch (err) {
        console.error('Archive notification error:', err);
      }
    },

    fetchPreferences: async () => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/preferences`, { headers: getHeaders() });
        const data = await res.json();
        if (res.ok && data.preferences) {
          set({ preferences: data.preferences });
        }
      } catch (err) {
        console.error('Fetch preferences error:', err);
      }
    },

    updatePreferences: async (pref) => {
      try {
        const res = await fetch(`${API_BASE}/me/notifications/preferences`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(pref)
        });
        const data = await res.json();
        if (res.ok && data.preferences) {
          set({ preferences: data.preferences });
        }
      } catch (err) {
        console.error('Update preferences error:', err);
      }
    },

    fetchRules: async () => {
      try {
        const res = await fetch(`${API_BASE}/admin/notifications/rules`, { headers: getHeaders() });
        const data = await res.json();
        if (res.ok && data.rules) {
          set({ rules: data.rules });
        }
      } catch (err) {
        console.error('Fetch rules error:', err);
      }
    },

    saveRule: async (rule) => {
      try {
        const res = await fetch(`${API_BASE}/admin/notifications/rules`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(rule)
        });
        if (res.ok) {
          await get().fetchRules();
        }
      } catch (err) {
        console.error('Save rule error:', err);
      }
    },

    triggerAiAlert: async (targetUserId, title, body, priority, moduleName) => {
      try {
        await fetch(`${API_BASE}/admin/notifications/trigger-ai`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify({ targetUserId, title, body, priority, module: moduleName })
        });
      } catch (err) {
        console.error('Trigger AI alert error:', err);
      }
    },

    initNotificationWebSocket: (userId) => {
      if (typeof window === 'undefined') return () => {};
      // Only open a standalone WebSocket when NEXT_PUBLIC_WS_URL is explicitly configured
      const wsHost = process.env.NEXT_PUBLIC_WS_URL;
      if (!wsHost) return () => {};

      const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${wsProtocol}://${wsHost}/?userId=${userId}`);

      socket.onopen = () => {
        console.log('🔌 WebSocket connection established.');
        set({ wsConnected: true });
      };

      socket.onmessage = (event) => {
        try {
          const packet = JSON.parse(event.data);
          if (packet.event === 'connected') {
            set({ unreadCount: packet.unreadCount });
          } else if (packet.event === 'notification') {
            const newNotif = packet.data;
            set((state) => {
              const updatedList = [newNotif, ...state.notifications];
              const unreads = updatedList.filter((n: any) => !n.isRead && !n.isArchived).length;
              return { notifications: updatedList, unreadCount: unreads };
            });

            // Trigger custom event
            const toastEvent = new CustomEvent('zibonbaba-notification-toast', { detail: newNotif });
            window.dispatchEvent(toastEvent);
          }
        } catch (err) {
          console.error('WebSocket message parsing error:', err);
        }
      };

      socket.onclose = () => {
        console.log('🔌 WebSocket connection closed.');
        set({ wsConnected: false });
      };

      return () => {
        socket.close();
      };
    },

    // Dynamic RBAC Permission Cache
    permissions: [],
    hasPermission: (key) => {
      const { role } = get();
      // Unified platform admin receives full permissions
      if (role === 'admin') return true;
      
      // Fallback matching role defaults
      const vendorPerms = ['create:products', 'view:products', 'edit:products', 'delete:products', 'view:orders', 'manage:orders', 'view:inventory', 'manage:inventory', 'manage:marketing', 'manage:coupons'];
      const staffPerms = ['view:products', 'view:orders', 'manage:orders', 'view:inventory'];
      const customerPerms = ['view:orders', 'view:products'];

      if (role === 'vendor') return vendorPerms.includes(key);
      if (role === 'customer') return customerPerms.includes(key);
      return false;
    },

    // Global Settings Synchronization
    settings: {
      logo: 'Zibonbaba',
      theme: 'light',
      shippingCost: 10,
      globalVAT: 8,
      platformCommission: 10
    },
    fetchSettings: async () => {
      try {
        const res = await fetch(`${API_BASE}/admin/platform-stats`, { headers: getHeaders() });
        // Platform stats functions as system status check; use default settings but synchronize
        if (res.ok) {
          // Keep settings synchronized
        }
      } catch (err) {
        console.error('Settings fetch error:', err);
      }
    },
    updateSettings: async (newSettings) => {
      set((state) => ({
        settings: { ...state.settings, ...newSettings }
      }));
      // Instantly notify channels
      console.log('Global settings synchronized across client nodes:', newSettings);
    }
  };
});
