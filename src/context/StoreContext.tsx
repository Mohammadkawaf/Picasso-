import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdminAuditLog,
  AdminNotification,
  AdminRole,
  AdminStaffMember,
  AppNotification,
  CartItem,
  Category,
  CustomerSummary,
  DeliveryConfig,
  DeliveryMethod,
  InventoryMovement,
  InventoryMovementType,
  Order,
  Product,
  ProductColor,
  ProductMatrixInput,
  Reservation,
  ShamCashSettings,
  StockAlert,
  StoreSettings,
  TransferProof,
  UserProfile,
} from '../types';
import { INITIAL_PRODUCTS } from '../data/products';
import { CATEGORIES } from '../data/categories';
import {
  MOCK_ADMIN_ORDERS,
  MOCK_ADMIN_RESERVATIONS,
  MOCK_CUSTOMERS,
  MOCK_STAFF,
} from '../data/adminMockData';
import {
  DEFAULT_STORE_SETTINGS,
  EMPTY_SHAMCASH_SETTINGS,
  RESERVATION_DURATION_HOURS,
  STORE_OFFICIAL_ADDRESS,
  buildSyntheticPhoneAuthEmail,
  canSubmitTransferProof,
  computeReservationExpiry,
  getColorAvailableStock,
  getGovernorateDeliveryConfig,
  isEmailIdentifier,
  isProductVariantAvailable,
  isShamCashConfigured,
  normalizeDeliveryConfig,
} from '../config/storeConfig';
import { isSupabaseEnabled, supabase } from '../lib/supabase';
import { getUniqueAdditionalCategoryIds } from '../utils/productCategories';
import {
  isPushConfigured,
  subscribeDeviceToPush,
  syncExistingPushSubscription,
  unsubscribeDeviceFromPush,
} from '../services/pushNotifications';
import {
  addProductColorInDb,
  addProductImageInDb,
  addStaffInDb,
  adjustProductStockInDb,
  adminClearAllStaffNotificationsInDb,
  adminClearAuditLogsInDb,
  adminDeleteAuditLogInDb,
  adminDeleteCustomerProfileInDb,
  adminDeleteInventoryMovementInDb,
  adminDeleteOrderInDb,
  adminDeleteProductColorInDb,
  adminDeleteProductVariantInDb,
  adminDeleteReservationInDb,
  adminDeleteStaffMemberInDb,
  adminDeleteStockAlertInDb,
  adminDeleteTransferProofInDb,
  adminUpdateCustomerProfileInDb,
  adminUpdateInventoryMovementInDb,
  adminUpdateOrderDetailsInDb,
  adminUpdateProductColorInDb,
  adminUpdateReservationDetailsInDb,
  adminUpdateStaffMemberInDb,
  adminUpdateStockAlertInDb,
  adminUpdateTransferProofInDb,
  assignStaffByEmailInDb,
  cancelReservationInDb,
  clearReadNotificationsInDb,
  createOrderInDb,
  createProductInDb,
  createProductMatrixInDb,
  createReservationInDb,
  deleteCategoryInDb,
  deleteNotificationInDb,
  deleteProductImageInDb,
  deleteProductInDb,
  ensureSupabaseSession,
  fetchAuditLogsFromDb,
  fetchCategoriesFromDb,
  fetchCurrentStaffRoleFromDb,
  fetchCustomerNotificationsFromDb,
  fetchCustomersForAdmin,
  fetchFavoritesFromDb,
  fetchInventoryMovementsFromDb,
  fetchOrdersFromDb,
  fetchBestSellerSalesFromDb,
  fetchProductsFromDb,
  fetchProfileFromDb,
  fetchReservationsFromDb,
  fetchServerNowFromDb,
  fetchShamCashSettingsFromDb,
  fetchStaffForAdmin,
  fetchStaffNotificationsFromDb,
  fetchStockAlertsForAdmin,
  fetchStoreSettingsFromDb,
  fetchTransferProofsFromDb,
  markAllNotificationsReadInDb,
  markStaffNotificationReadInDb,
  recordInStoreSaleInDb,
  releaseExpiredReservationsInDb,
  resolveLoginEmailInDb,
  reviewTransferProofInDb,
  saveCategoryInDb,
  saveProductVariantsInDb,
  submitStockAlertInDb,
  submitTransferProofInDb,
  toggleFavoriteInDb,
  toggleStaffActiveInDb,
  updateOrderStatusInDb,
  updateProductImageMetaInDb,
  updateProductInDb,
  updateProfileInDb,
  updateReservationStatusInDb,
  updateShamCashSettingsInDb,
  updateStaffRoleInDb,
  updateStockAlertStatusInDb,
  updateDeliveryConfigInDb,
  updateStoreSettingsInDb,
  updateVariantStockInDb,
} from '../services/supabaseStore';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  isSupabaseEnabled: boolean;
  isAuthLoading: boolean;
  canAccessAdmin: boolean;
  serverClockOffsetMs: number;
  products: Product[];
  bestSellerSales: Record<string, number>;
  categories: Category[];
  allCategories: Category[];
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  favorites: string[];
  user: UserProfile | null;
  staffRole: AdminRole | null;
  orders: Order[];
  reservations: Reservation[];
  customers: CustomerSummary[];
  staffMembers: AdminStaffMember[];
  notifications: AdminNotification[];
  customerNotifications: AppNotification[];
  auditLogs: AdminAuditLog[];
  stockAlerts: StockAlert[];
  inventoryMovements: InventoryMovement[];
  notificationSoundEnabled: boolean;
  toggleNotificationSound: () => void;
  markNotificationRead: (id: string) => Promise<void> | void;
  markAllNotificationsRead: () => Promise<void> | void;
  deleteNotification: (id: string) => Promise<void> | void;
  clearReadNotifications: () => Promise<void> | void;
  markCustomerNotificationRead: (id: string) => Promise<void> | void;
  markAllCustomerNotificationsRead: () => Promise<void> | void;
  deleteCustomerNotification: (id: string) => Promise<void> | void;
  clearReadCustomerNotifications: () => Promise<void> | void;
  requestBrowserNotifications: () => Promise<boolean>;
  toasts: ToastMessage[];
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
  addToCart: (product: Product, color: ProductColor, size?: string, quantity?: number) => void;
  updateCartQuantity: (cartItemId: string, quantity: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string) => Promise<void> | void;
  isFavorite: (productId: string) => boolean;
  loginSession: (profile: UserProfile) => void;
  loginWithPassword: (identifier: string, password: string) => Promise<boolean>;
  registerWithPassword: (payload: {
    fullName: string;
    email?: string;
    phone: string;
    preferredSize?: string;
    password: string;
  }) => Promise<'signed_in' | 'confirm_email' | 'error'>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  isPasswordRecovery: boolean;
  updatePassword: (newPassword: string) => Promise<boolean>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void> | void;
  logoutSession: () => Promise<void> | void;
  createOrderRequest: (payload: {
    customerName: string;
    customerPhone: string;
    city: string;
    address: string;
    notes?: string;
    items: CartItem[];
    deliveryMethod?: DeliveryMethod;
  }) => Promise<Order | null>;
  createOrderFromReservation: (reservationId: string) => Promise<Order | null>;
  createReservationRequest: (payload: {
    product: Product;
    color: ProductColor;
    size?: string;
    customerName: string;
    customerPhone: string;
    pickupBranch?: string;
  }) => Promise<Reservation | null>;
  cancelReservation: (reservationId: string) => Promise<void> | void;
  submitStockAlert: (payload: {
    productId: string;
    colorId?: string | null;
    sizeLabel?: string;
    contactPhone: string;
  }) => Promise<boolean>;
  updateStockAlertStatus: (alertId: string, status: StockAlert['status']) => Promise<void> | void;
  updateStockAlertDetails: (payload: {
    alertId: string;
    contactPhone: string;
    sizeLabel: string;
    status: StockAlert['status'];
  }) => Promise<boolean>;
  deleteStockAlert: (alertId: string) => Promise<void> | void;
  recordInStoreSale: (payload: {
    variantId: string;
    quantity: number;
    unitPrice?: number;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  }) => Promise<Order | null>;
  addProduct: (product: Product) => Promise<void> | void;
  createProductMatrix: (input: ProductMatrixInput) => Promise<boolean>;
  updateProduct: (product: Product) => Promise<void> | void;
  adjustProductStock: (productId: string, delta: number) => Promise<void> | void;
  updateVariantStock: (variantId: string, stockQuantity: number) => Promise<void> | void;
  deleteProductVariant: (variantId: string) => Promise<void> | void;
  saveProductVariants: (
    productId: string,
    entries: Array<{ colorId: string; sizeLabel?: string; stockQuantity: number }>
  ) => Promise<boolean>;
  addProductColor: (payload: {
    productId: string;
    colorName: string;
    colorHex: string;
    imageUrl?: string;
    initialStock?: number;
  }) => Promise<void> | void;
  updateProductColor: (payload: {
    productId: string;
    colorId: string;
    name: string;
    hex: string;
  }) => Promise<boolean>;
  deleteProductColor: (productId: string, colorId: string) => Promise<void> | void;
  updateInventoryMovement: (payload: {
    movementId: string;
    movementType: InventoryMovementType;
    quantityDelta: number;
    unitPriceSyp: number;
    note: string;
  }) => Promise<boolean>;
  deleteInventoryMovement: (movementId: string) => Promise<void> | void;
  addProductImage: (payload: {
    productId: string;
    imageUrl: string;
    colorId?: string | null;
    isPrimary?: boolean;
  }) => Promise<void> | void;
  updateProductImageMeta: (payload: {
    imageId: string;
    productId: string;
    colorId: string | null;
    isPrimary?: boolean;
  }) => Promise<void> | void;
  deleteProductImage: (imageId: string, productId?: string) => Promise<void> | void;
  deleteProduct: (productId: string) => Promise<void> | void;
  saveCategory: (payload: {
    id?: string;
    name: string;
    group: 'shoes' | 'bags';
    description: string;
    sortOrder: number;
    isActive: boolean;
  }) => Promise<void> | void;
  deleteCategory: (categoryId: string) => Promise<void> | void;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void> | void;
  updateOrderDetails: (payload: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    city: string;
    address: string;
    notes: string;
    totalAmount: number;
    status?: Order['status'];
  }) => Promise<boolean>;
  deleteOrder: (orderId: string, restoreStock?: boolean) => Promise<void> | void;
  updateReservationStatus: (reservationId: string, status: Reservation['status']) => Promise<void> | void;
  updateReservationDetails: (payload: {
    reservationId: string;
    customerName: string;
    customerPhone: string;
    pickupBranch: string;
    status?: Reservation['status'];
  }) => Promise<boolean>;
  deleteReservation: (reservationId: string) => Promise<void> | void;
  shamCashSettings: ShamCashSettings;
  isShamCashReady: boolean;
  updateShamCashSettings: (settings: ShamCashSettings) => Promise<void> | void;
  storeSettings: StoreSettings;
  updateStoreSettings: (settings: StoreSettings) => Promise<void> | void;
  updateDeliveryConfig: (config: DeliveryConfig) => Promise<boolean>;
  transferProofs: TransferProof[];
  submitTransferProof: (payload: {
    orderId: string;
    receiptImage?: string;
    senderName?: string;
    senderPhone?: string;
    transactionRef?: string;
  }) => Promise<TransferProof | null>;
  approveTransferProof: (proofId: string) => Promise<void> | void;
  rejectTransferProof: (proofId: string, reason: string) => Promise<void> | void;
  updateTransferProofDetails: (payload: {
    proofId: string;
    amountSyp: number;
    senderName?: string;
    senderPhone?: string;
    transactionRef?: string;
    rejectionReason?: string;
  }) => Promise<boolean>;
  deleteTransferProof: (proofId: string) => Promise<void> | void;
  updateCustomerProfile: (payload: {
    userId: string;
    fullName: string;
    phone: string;
    city: string;
    address?: string;
    preferredSize?: string;
  }) => Promise<boolean>;
  deleteCustomerProfile: (userId: string) => Promise<void> | void;
  addStaffMember: (payload: {
    fullName: string;
    email: string;
    phone: string;
    role: AdminRole;
  }) => Promise<void> | void;
  assignStaffByEmail: (payload: {
    email: string;
    role: AdminRole;
    fullName?: string;
    phone?: string;
  }) => Promise<boolean>;
  updateStaffRole: (staffId: string, role: AdminRole) => Promise<void> | void;
  updateStaffMember: (payload: {
    staffId: string;
    fullName: string;
    phone: string;
    role: AdminRole;
    active: boolean;
  }) => Promise<boolean>;
  deleteStaffMember: (staffId: string) => Promise<void> | void;
  toggleStaffActive: (id: string) => Promise<void> | void;
  clearAllNotifications: () => Promise<void> | void;
  deleteAuditLog: (logId: string) => Promise<void> | void;
  clearAuditLogs: () => Promise<void> | void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // WebView storage quota fallback
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_products_v2', INITIAL_PRODUCTS)
  );
  const [remoteBestSellerSales, setRemoteBestSellerSales] = useState<Record<string, number>>({});
  const [allCategories, setAllCategories] = useState<Category[]>(
    CATEGORIES.map((c, idx) => ({ ...c, sortOrder: idx, isActive: true }))
  );
  const categories = useMemo(
    () => allCategories.filter((c) => c.isActive !== false),
    [allCategories]
  );
  const [cart, setCart] = useState<CartItem[]>(() => readStorage('picasso_cart_v1', []));
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_favorites_v1', ['pic-sh-001', 'pic-bg-001'])
  );
  const [user, setUser] = useState<UserProfile | null>(() =>
    isSupabaseEnabled ? null : readStorage<UserProfile | null>('picasso_user_v1', null)
  );
  const [staffRole, setStaffRole] = useState<AdminRole | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(isSupabaseEnabled);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [orders, setOrders] = useState<Order[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_orders_v1', MOCK_ADMIN_ORDERS)
  );
  const [reservations, setReservations] = useState<Reservation[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_reservations_v2', MOCK_ADMIN_RESERVATIONS)
  );
  const [customers, setCustomers] = useState<CustomerSummary[]>(() =>
    isSupabaseEnabled ? [] : MOCK_CUSTOMERS
  );
  const [staffMembers, setStaffMembers] = useState<AdminStaffMember[]>(() =>
    isSupabaseEnabled ? [] : MOCK_STAFF
  );
  const [notifications, setNotifications] = useState<AdminNotification[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_staff_notifs_v1', [])
  );
  const [customerNotifications, setCustomerNotifications] = useState<AppNotification[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_cust_notifs_v1', [])
  );
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState<boolean>(() =>
    readStorage('picasso_notif_sound_v1', true)
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [stockAlerts, setStockAlerts] = useState<StockAlert[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_stock_alerts_v1', [])
  );
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_inv_movements_v1', [])
  );
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [shamCashSettings, setShamCashSettings] = useState<ShamCashSettings>(() =>
    isSupabaseEnabled
      ? EMPTY_SHAMCASH_SETTINGS
      : readStorage('picasso_shamcash_settings_v1', EMPTY_SHAMCASH_SETTINGS)
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    isSupabaseEnabled
      ? DEFAULT_STORE_SETTINGS
      : readStorage('picasso_store_settings_v1', DEFAULT_STORE_SETTINGS)
  );
  const [transferProofs, setTransferProofs] = useState<TransferProof[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_transfer_proofs_v1', [])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const realtimeTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const playNotificationChime = useCallback(() => {
    if (!notificationSoundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const playNote = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };
      playNote(587.33, now, 0.14);
      playNote(880, now + 0.11, 0.22);
    } catch {
      // Ignore if audio context requires user gesture
    }
  }, [notificationSoundEnabled]);

  const toggleNotificationSound = useCallback(() => {
    setNotificationSoundEnabled((prev) => {
      const next = !prev;
      writeStorage('picasso_notif_sound_v1', next);
      showToast(next ? 'تم تفعيل صوت تنبيهات الإشعارات' : 'تم كتم صوت تنبيهات الإشعارات', 'info');
      return next;
    });
  }, [showToast]);

  const pushBrowserNotification = useCallback((title: string, body?: string, tag?: string) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body: body || '',
          icon: '/pwa-192x192.png',
          ...(tag ? { tag } : {}),
        });
      } catch {
        // Ignore in WebViews blocking Notification constructor
      }
    }
  }, []);

  const requestBrowserNotifications = useCallback(async (): Promise<boolean> => {
    if (user?.id && isPushConfigured()) {
      const result = await subscribeDeviceToPush(user.id);
      showToast(result.message, result.ok ? 'success' : 'info');
      return result.ok;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('هذا المتصفح لا يدعم تنبيهات النظام الخارجية', 'info');
      return false;
    }
    if (Notification.permission === 'granted') {
      showToast('التنبيهات الفورية مفعلة بالفعل', 'success');
      return true;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        showToast('تم تفعيل التنبيهات الفورية بنجاح', 'success');
        return true;
      }
      showToast('لم يتم منح إذن التنبيهات', 'info');
      return false;
    } catch {
      return false;
    }
  }, [showToast, user?.id]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Persist local fallback state only when Supabase is not configured
  useEffect(() => {
    writeStorage('picasso_cart_v1', cart);
  }, [cart]);

  useEffect(() => {
    if (isSupabaseEnabled) return;
    writeStorage('picasso_products_v2', products);
    writeStorage('picasso_favorites_v1', favorites);
    writeStorage('picasso_user_v1', user);
    writeStorage('picasso_orders_v1', orders);
    writeStorage('picasso_reservations_v2', reservations);
    writeStorage('picasso_shamcash_settings_v1', shamCashSettings);
    writeStorage('picasso_store_settings_v1', storeSettings);
    writeStorage('picasso_transfer_proofs_v1', transferProofs);
    writeStorage('picasso_stock_alerts_v1', stockAlerts);
    writeStorage('picasso_inv_movements_v1', inventoryMovements);
    writeStorage('picasso_staff_notifs_v1', notifications);
    writeStorage('picasso_cust_notifs_v1', customerNotifications);
  }, [
    products,
    favorites,
    user,
    orders,
    reservations,
    shamCashSettings,
    storeSettings,
    transferProofs,
    stockAlerts,
    inventoryMovements,
    notifications,
    customerNotifications,
  ]);

  const hydrateFromSupabase = useCallback(async () => {
    if (!isSupabaseEnabled || !supabase) {
      setIsAuthLoading(false);
      return;
    }

    try {
      await releaseExpiredReservationsInDb();

      const { data: sessionData } = await supabase.auth.getSession();
      const authUser = sessionData.session?.user;
      const isSignedInRealUser = Boolean(authUser && !authUser.is_anonymous);

      const role = isSignedInRealUser && authUser
        ? await fetchCurrentStaffRoleFromDb(authUser.id)
        : null;

      const [cats, prods, settings, stSettings, serverNowMs, bestSales] = await Promise.all([
        fetchCategoriesFromDb(Boolean(role)),
        fetchProductsFromDb(),
        fetchShamCashSettingsFromDb(),
        fetchStoreSettingsFromDb(),
        fetchServerNowFromDb(),
        fetchBestSellerSalesFromDb(24),
      ]);

      if (serverNowMs !== null) {
        setServerClockOffsetMs(serverNowMs - Date.now());
      }
      if (cats.length > 0) setAllCategories(cats);
      setProducts(prods);
      setRemoteBestSellerSales(bestSales);
      setShamCashSettings(settings);
      setStoreSettings(stSettings);

      if (!isSignedInRealUser || !authUser) {
        setUser(null);
        setStaffRole(null);
        setFavorites([]);
        setOrders([]);
        setReservations([]);
        setTransferProofs([]);
        setCustomers([]);
        setStaffMembers([]);
        setNotifications([]);
        setCustomerNotifications([]);
        setAuditLogs([]);
        setStockAlerts([]);
        setInventoryMovements([]);
        return;
      }

      const [profile, favs, ords, resvs, proofs, custNotifs] = await Promise.all([
        fetchProfileFromDb(authUser.id),
        fetchFavoritesFromDb(authUser.id),
        fetchOrdersFromDb(),
        fetchReservationsFromDb(),
        fetchTransferProofsFromDb(),
        fetchCustomerNotificationsFromDb(authUser.id),
      ]);

      setUser(
        profile || {
          id: authUser.id,
          fullName:
            (authUser.user_metadata?.full_name as string | undefined) ||
            authUser.email?.split('@')[0] ||
            'عميلة بيكاسو',
          email: authUser.email || '',
          phone: (authUser.user_metadata?.phone as string | undefined) || '',
          preferredSize: (authUser.user_metadata?.preferred_size as string | undefined) || '',
          city: 'حلب',
        }
      );
      setStaffRole(role);
      setFavorites(favs);
      setOrders(ords);
      setReservations(resvs);
      setTransferProofs(proofs);
      setCustomerNotifications(custNotifs);

      if (role) {
        const [custs, notifs, alerts, movements] = await Promise.all([
          fetchCustomersForAdmin(),
          fetchStaffNotificationsFromDb(),
          fetchStockAlertsForAdmin(),
          fetchInventoryMovementsFromDb(),
        ]);
        setCustomers(custs);
        setNotifications(notifs);
        setStockAlerts(alerts);
        setInventoryMovements(movements);
        if (role === 'manager') {
          const [staffList, logs] = await Promise.all([
            fetchStaffForAdmin(),
            fetchAuditLogsFromDb(),
          ]);
          setStaffMembers(staffList);
          setAuditLogs(logs);
        } else {
          setStaffMembers([]);
          setAuditLogs([]);
        }
      } else {
        setCustomers([]);
        setStaffMembers([]);
        setNotifications([]);
        setAuditLogs([]);
        setStockAlerts([]);
        setInventoryMovements([]);
      }
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return;
    void hydrateFromSupabase();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      void hydrateFromSupabase();
    });
    return () => subscription.unsubscribe();
  }, [hydrateFromSupabase]);

  // Supabase Realtime: sync public catalog/settings & user/staff live events
  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return;

    const scheduleRefresh = () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      realtimeTimerRef.current = window.setTimeout(() => {
        void hydrateFromSupabase();
      }, 350);
    };

    const publicChannel = supabase
      .channel('picasso-public-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'product_variants' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_settings' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      if (supabase) {
        void supabase.removeChannel(publicChannel);
      }
    };
  }, [hydrateFromSupabase]);

  useEffect(() => {
    if (!isSupabaseEnabled || !supabase || !user?.id) return;

    const scheduleSessionRefresh = () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      realtimeTimerRef.current = window.setTimeout(() => {
        void hydrateFromSupabase();
      }, 350);
    };

    const sessionChannel = supabase
      .channel(`picasso-session-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload) => {
          if (payload.eventType === 'INSERT' && staffRole) {
            showToast('وصل طلب جديد للمتجر الآن', 'info');
            playNotificationChime();
            pushBrowserNotification('PICASSO – طلب جديد', 'تم تسجيل طلب جديد في المتجر الآن');
          }
          scheduleSessionRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations' },
        (payload) => {
          if (payload.eventType === 'INSERT' && staffRole) {
            showToast('تم تثبيت حجز مجاني جديد (24 ساعة)', 'info');
            playNotificationChime();
            pushBrowserNotification('PICASSO – حجز مجاني جديد', 'بانتظار مراجعة الإدارة في سجل الحجوزات');
          }
          scheduleSessionRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transfer_proofs' },
        (payload) => {
          if (payload.eventType === 'INSERT' && staffRole) {
            showToast('أُرسل إثبات تحويل شام كاش جديد للمراجعة', 'info');
            playNotificationChime();
            pushBrowserNotification('PICASSO – حوالة شام كاش جديدة', 'بانتظار مراجعة الإدارة وتأكيد الدفع');
          }
          scheduleSessionRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_alerts' },
        scheduleSessionRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newRow = payload.new as
              | {
                  id?: string;
                  recipient_user_id?: string | null;
                  target_staff_role?: string | null;
                  title?: string;
                  body?: string;
                }
              | undefined;
            if (newRow?.recipient_user_id === user.id && newRow?.title) {
              showToast(newRow.title, 'info');
              playNotificationChime();
              pushBrowserNotification(
                newRow.title,
                newRow.body || '',
                newRow.id ? `picasso-${newRow.id}` : undefined
              );
            } else if (newRow?.target_staff_role && staffRole && newRow?.title) {
              playNotificationChime();
            }
          }
          scheduleSessionRefresh();
        }
      )
      .subscribe();

    return () => {
      if (supabase) {
        void supabase.removeChannel(sessionChannel);
      }
    };
  }, [user?.id, staffRole, hydrateFromSupabase, showToast, pushBrowserNotification, playNotificationChime]);

  // Keep an already-granted Web Push subscription bound to the active authenticated user
  useEffect(() => {
    if (!isSupabaseEnabled || !user?.id) return;
    void syncExistingPushSubscription(user.id);
  }, [user?.id]);

  const isShamCashReady = isShamCashConfigured(shamCashSettings);

  const addToCart = (
    product: Product,
    selectedColor: ProductColor,
    selectedSize?: string,
    quantity = 1
  ) => {
    if (!isProductVariantAvailable(product, selectedColor.id, selectedSize)) {
      showToast('عذراً، اللون أو المقاس المحدد غير متوفر حالياً', 'error');
      return;
    }
    const maxStock = getColorAvailableStock(product, selectedColor.id, selectedSize);
    if (maxStock <= 0) {
      showToast('عذراً، نفدت كمية هذا اللون والمقاس حالياً', 'error');
      return;
    }
    const itemKey = `${product.id}-${selectedColor.id}-${selectedSize || 'nosize'}`;
    const existingItem = cart.find((i) => i.id === itemKey);
    if (existingItem && existingItem.quantity >= maxStock) {
      showToast(`الحد الأقصى المتوفر من هذا اللون والمقاس هو ${maxStock} قطعة`, 'info');
      return;
    }
    const nextQty = Math.min((existingItem?.quantity || 0) + quantity, maxStock);
    setCart((prev) => {
      const existing = prev.find((i) => i.id === itemKey);
      if (existing) {
        return prev.map((i) => (i.id === itemKey ? { ...i, quantity: nextQty } : i));
      }
      return [
        ...prev,
        {
          id: itemKey,
          product,
          selectedColor,
          selectedSize,
          quantity: Math.min(quantity, maxStock),
        },
      ];
    });
    showToast(`تمت إضافة "${product.name}" إلى سلة المشتريات`, 'success');
  };

  const updateCartQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    const targetItem = cart.find((i) => i.id === cartItemId);
    if (!targetItem) return;
    const liveProduct = products.find((p) => p.id === targetItem.product.id) || targetItem.product;
    const maxStock = getColorAvailableStock(
      liveProduct,
      targetItem.selectedColor.id,
      targetItem.selectedSize
    );
    if (maxStock <= 0) {
      removeFromCart(cartItemId);
      showToast('نفدت الكمية المتوفرة من هذا اللون والمقاس', 'error');
      return;
    }
    if (quantity > maxStock) {
      showToast(`المتوفر حالياً من هذا اللون والمقاس ${maxStock} قطعة فقط`, 'info');
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === cartItemId
          ? { ...item, product: liveProduct, quantity: Math.min(quantity, maxStock) }
          : item
      )
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
    showToast('تمت إزالة المنتج من السلة', 'info');
  };

  const clearCart = () => setCart([]);

  const toggleFavorite = async (productId: string) => {
    const exists = favorites.includes(productId);
    if (isSupabaseEnabled) {
      if (!user) {
        showToast('يرجى تسجيل الدخول لإضافة المنتج إلى المفضلة', 'info');
        return;
      }
      try {
        const uid = await ensureSupabaseSession();
        await toggleFavoriteInDb(uid, productId, exists);
        setFavorites((prev) =>
          exists ? prev.filter((id) => id !== productId) : [...prev, productId]
        );
        showToast(
          exists ? 'تمت إزالة المنتج من المفضلة' : 'تمت إضافة المنتج إلى المفضلة',
          exists ? 'info' : 'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث المفضلة', 'error');
      }
      return;
    }

    setFavorites((prev) => {
      if (exists) {
        showToast('تمت إزالة المنتج من المفضلة', 'info');
        return prev.filter((id) => id !== productId);
      }
      showToast('تمت إضافة المنتج إلى المفضلة', 'success');
      return [...prev, productId];
    });
  };

  const isFavorite = (productId: string) => favorites.includes(productId);

  const loginSession = (profile: UserProfile) => {
    setUser(profile);
    showToast(`أهلاً بكِ ${profile.fullName} في متجر بيكاسو`, 'success');
  };

  const loginWithPassword = async (identifier: string, password: string): Promise<boolean> => {
    const trimmed = identifier.trim();
    if (!isSupabaseEnabled || !supabase) {
      const isEmail = isEmailIdentifier(trimmed);
      loginSession({
        id: `usr-${Date.now()}`,
        fullName: isEmail ? trimmed.split('@')[0] : 'عميلة بيكاسو',
        email: isEmail ? trimmed : buildSyntheticPhoneAuthEmail(trimmed),
        phone: isEmail ? '' : trimmed,
        city: 'حلب',
      });
      return true;
    }

    const resolvedEmail = await resolveLoginEmailInDb(trimmed);
    if (!resolvedEmail) {
      showToast('بيانات الدخول غير صحيحة', 'error');
      return false;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });
    if (error || !data.user) {
      showToast('رقم الهاتف / البريد الإلكتروني أو كلمة المرور غير صحيحة', 'error');
      return false;
    }
    await hydrateFromSupabase();
    showToast('تم تسجيل الدخول بنجاح', 'success');
    return true;
  };

  const registerWithPassword = async (payload: {
    fullName: string;
    email?: string;
    phone: string;
    preferredSize?: string;
    password: string;
  }): Promise<'signed_in' | 'confirm_email' | 'error'> => {
    const cleanEmail = (payload.email || '').trim().toLowerCase();
    if (!cleanEmail || !isEmailIdentifier(cleanEmail)) {
      showToast('يرجى إدخال بريد إلكتروني صحيح لإتمام إنشاء الحساب', 'error');
      return 'error';
    }

    if (!isSupabaseEnabled || !supabase) {
      loginSession({
        id: `usr-${Date.now()}`,
        fullName: payload.fullName.trim(),
        email: cleanEmail,
        phone: payload.phone.trim(),
        preferredSize: payload.preferredSize || '',
        city: 'حلب',
      });
      return 'signed_in';
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          phone: payload.phone.trim(),
          preferred_size: payload.preferredSize || '',
        },
      },
    });
    if (error) {
      showToast(error.message || 'تعذر إنشاء الحساب', 'error');
      return 'error';
    }
    if (data.session) {
      await hydrateFromSupabase();
      showToast(`أهلاً بكِ ${payload.fullName.trim()} في متجر بيكاسو`, 'success');
      return 'signed_in';
    }
    showToast('تم إنشاء الحساب! يرجى تأكيد بريدكِ الإلكتروني ثم تسجيل الدخول.', 'info');
    return 'confirm_email';
  };

  const requestPasswordReset = async (email: string): Promise<boolean> => {
    if (!isSupabaseEnabled || !supabase) {
      showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدكِ', 'success');
      return true;
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      redirectTo ? { redirectTo } : undefined
    );
    if (error) {
      showToast(error.message || 'تعذر إرسال رابط الاستعادة', 'error');
      return false;
    }
    showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدكِ', 'success');
    return true;
  };

  const updatePassword = async (newPassword: string): Promise<boolean> => {
    if (!isSupabaseEnabled || !supabase) {
      setIsPasswordRecovery(false);
      showToast('تم تعيين كلمة المرور الجديدة بنجاح', 'success');
      return true;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      showToast(
        error.message || 'تعذر تحديث كلمة المرور — تأكدي من صلاحية رابط الاستعادة',
        'error'
      );
      return false;
    }
    setIsPasswordRecovery(false);
    await hydrateFromSupabase();
    showToast('تم تعيين كلمة المرور الجديدة بنجاح', 'success');
    return true;
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (isSupabaseEnabled && user) {
      try {
        await updateProfileInDb(user.id, updates, user.email);
        setUser((prev) => (prev ? { ...prev, ...updates } : prev));
        showToast('تم تحديث بيانات حسابك بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث الملف الشخصي', 'error');
      }
      return;
    }
    setUser((prev) => (prev ? { ...prev, ...updates } : prev));
    showToast('تم تحديث بيانات حسابك بنجاح', 'success');
  };

  const logoutSession = async () => {
    if (isSupabaseEnabled && supabase) {
      // Remove this device's push subscription BEFORE signing out so shared devices never leak notifications
      await unsubscribeDeviceFromPush();
      await supabase.auth.signOut();
      await hydrateFromSupabase();
    } else {
      setUser(null);
    }
    showToast('تم تسجيل الخروج بنجاح', 'info');
  };

  const createOrderRequest = async (payload: {
    customerName: string;
    customerPhone: string;
    city: string;
    address: string;
    notes?: string;
    items: CartItem[];
    deliveryMethod?: DeliveryMethod;
  }): Promise<Order | null> => {
    if (isSupabaseEnabled) {
      try {
        const created = await createOrderInDb(payload);
        clearCart();
        await hydrateFromSupabase();
        showToast(`تم تسجيل طلبك رقم ${created.orderNumber} بانتظار تأكيد الدفع`, 'success');
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إنشاء الطلب', 'error');
        return null;
      }
    }

    const itemsTotal = payload.items.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );
    const method: DeliveryMethod =
      payload.deliveryMethod === 'home_delivery' ? 'home_delivery' : 'pickup';
    let deliveryFeeSyp = 0;
    if (method === 'home_delivery') {
      const cfg = normalizeDeliveryConfig(storeSettings.deliveryConfig);
      if (!cfg.enabled) {
        showToast('خدمة التوصيل للمنزل غير متاحة حالياً', 'error');
        return null;
      }
      const gov = getGovernorateDeliveryConfig(cfg, payload.city);
      if (!gov || !gov.enabled) {
        showToast(`التوصيل إلى محافظة ${payload.city} غير متاح حالياً`, 'error');
        return null;
      }
      deliveryFeeSyp = Math.max(0, Math.round(gov.feeSyp || 0));
    }

    const totalAmount = itemsTotal + deliveryFeeSyp;
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `PIC-2026-${Math.floor(1050 + Math.random() * 8900)}`,
      deliveryMethod: method,
      deliveryFeeSyp,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      city: payload.city,
      address: payload.address,
      notes: payload.notes,
      items: payload.items.map((i) => ({
        productId: i.product.id,
        productName: i.product.name,
        colorName: i.selectedColor.name,
        size: i.selectedSize,
        quantity: i.quantity,
        unitPrice: i.product.price,
        image: i.product.images[0],
      })),
      totalAmount,
      status: 'pending',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    showToast(`تم تسجيل طلبك رقم ${newOrder.orderNumber} بانتظار تأكيد الدفع`, 'success');
    return newOrder;
  };

  const createOrderFromReservation = async (reservationId: string): Promise<Order | null> => {
    const targetRes = reservations.find((r) => r.id === reservationId);
    if (!targetRes || targetRes.status !== 'active') {
      showToast('الحجز غير متاح للتحويل إلى طلب شراء حالياً', 'error');
      return null;
    }

    const product = products.find((p) => p.id === targetRes.productId);
    const color =
      product?.colors.find((c) => c.name === targetRes.colorName) ||
      product?.colors[0] || {
        id: 'c-res',
        name: targetRes.colorName,
        hex: '#141416',
      };

    if (isSupabaseEnabled) {
      try {
        if (!product) throw new Error('تعذر العثور على بيانات المنتج المرتبط بالحجز');
        const created = await createOrderInDb({
          customerName: targetRes.customerName,
          customerPhone: targetRes.customerPhone,
          city: user?.city || 'حلب',
          address: targetRes.pickupBranch || STORE_OFFICIAL_ADDRESS,
          notes: `تحويل الحجز المجاني رقم ${targetRes.reservationNumber} إلى شراء عبر شام كاش`,
          items: [
            {
              id: `res-${targetRes.id}`,
              product,
              selectedColor: color,
              selectedSize: targetRes.size,
              quantity: 1,
            },
          ],
          reservationId: targetRes.id,
        });
        await hydrateFromSupabase();
        showToast(`تم تحويل الحجز إلى طلب رقم ${created.orderNumber} — أكملي التحويل عبر شام كاش`, 'success');
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحويل الحجز إلى طلب شراء', 'error');
        return null;
      }
    }

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `PIC-2026-${Math.floor(1050 + Math.random() * 8900)}`,
      customerName: targetRes.customerName,
      customerPhone: targetRes.customerPhone,
      city: user?.city || 'حلب',
      address: targetRes.pickupBranch || STORE_OFFICIAL_ADDRESS,
      notes: `تحويل الحجز رقم ${targetRes.reservationNumber} إلى طلب شراء`,
      items: [
        {
          productId: targetRes.productId,
          productName: targetRes.productName,
          colorName: targetRes.colorName,
          size: targetRes.size,
          quantity: 1,
          unitPrice: targetRes.unitPrice,
          image: targetRes.productImage,
        },
      ],
      totalAmount: targetRes.unitPrice,
      status: 'pending',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setOrders((prev) => [newOrder, ...prev]);
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'completed' } : r))
    );
    showToast(`تم تحويل الحجز إلى طلب رقم ${newOrder.orderNumber}`, 'success');
    return newOrder;
  };

  const createReservationRequest = async (payload: {
    product: Product;
    color: ProductColor;
    size?: string;
    customerName: string;
    customerPhone: string;
    pickupBranch?: string;
  }): Promise<Reservation | null> => {
    if (!isProductVariantAvailable(payload.product, payload.color.id, payload.size)) {
      showToast('عذراً، لا يمكن حجز منتج أو لون أو مقاس غير متوفر حالياً', 'error');
      return null;
    }

    if (isSupabaseEnabled) {
      try {
        const created = await createReservationInDb({
          product: payload.product,
          color: payload.color,
          size: payload.size,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
        });
        await hydrateFromSupabase();
        showToast(
          `تم حجز المنتج مجاناً لمدة ${RESERVATION_DURATION_HOURS} ساعة (${created.reservationNumber})`,
          'success'
        );
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تثبيت الحجز', 'error');
        return null;
      }
    }

    const timing = computeReservationExpiry(undefined, RESERVATION_DURATION_HOURS);
    const newReservation: Reservation = {
      id: `res-${Date.now()}`,
      reservationNumber: `RES-${Math.floor(890 + Math.random() * 900)}`,
      productId: payload.product.id,
      productName: payload.product.name,
      productImage: payload.product.images[0],
      unitPrice: payload.product.price,
      colorName: payload.color.name,
      size: payload.size,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      pickupBranch: payload.pickupBranch || STORE_OFFICIAL_ADDRESS,
      durationHours: timing.durationHours,
      expiresAtUtc: timing.expiresAtUtc,
      holdUntil: timing.holdUntil,
      status: 'active',
      createdAt: timing.createdAt,
    };
    setReservations((prev) => [newReservation, ...prev]);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== payload.product.id) return p;
        const nextSizeStock =
          payload.size && p.sizeStock
            ? { ...p.sizeStock, [payload.size]: Math.max(0, (p.sizeStock[payload.size] ?? 1) - 1) }
            : p.sizeStock;
        return { ...p, stock: Math.max(0, p.stock - 1), sizeStock: nextSizeStock };
      })
    );
    showToast(
      `تم حجز المنتج مجاناً لمدة ${RESERVATION_DURATION_HOURS} ساعة (${newReservation.reservationNumber})`,
      'success'
    );
    return newReservation;
  };

  const cancelReservation = async (reservationId: string) => {
    const target = reservations.find((r) => r.id === reservationId);
    if (isSupabaseEnabled) {
      try {
        await cancelReservationInDb(reservationId);
        await hydrateFromSupabase();
        showToast('تم إلغاء الحجز وتحرير القطعة للمخزون', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إلغاء الحجز', 'error');
      }
      return;
    }

    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status: 'cancelled' } : r))
    );
    if (target && (target.status === 'active' || target.status === 'confirmed')) {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== target.productId) return p;
          const nextSizeStock =
            target.size && p.sizeStock
              ? { ...p.sizeStock, [target.size]: (p.sizeStock[target.size] ?? 0) + 1 }
              : p.sizeStock;
          return { ...p, stock: p.stock + 1, sizeStock: nextSizeStock };
        })
      );
    }
    showToast('تم إلغاء الحجز وتحرير القطعة للمخزون', 'info');
  };

  const submitStockAlert = async (payload: {
    productId: string;
    colorId?: string | null;
    sizeLabel?: string;
    contactPhone: string;
  }): Promise<boolean> => {
    if (isSupabaseEnabled) {
      try {
        await submitStockAlertInDb(payload);
        showToast('تم تسجيل طلبكِ — سننبّهكِ فور توفر المقاس من جديد', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تسجيل طلب التنبيه', 'error');
        return false;
      }
    }

    const product = products.find((p) => p.id === payload.productId);
    const col = product?.colors.find((c) => c.id === payload.colorId);
    const created: StockAlert = {
      id: `alt-${Date.now()}`,
      productId: payload.productId,
      productName: product?.name,
      colorId: payload.colorId || null,
      colorName: col?.name,
      sizeLabel: payload.sizeLabel,
      contactPhone: payload.contactPhone,
      status: 'waiting',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setStockAlerts((prev) => [created, ...prev]);
    showToast('تم تسجيل طلبكِ — سننبّهكِ فور توفر المقاس من جديد', 'success');
    return true;
  };

  const updateStockAlertStatus = async (alertId: string, status: StockAlert['status']) => {
    if (isSupabaseEnabled) {
      try {
        await updateStockAlertStatusInDb(alertId, status);
        await hydrateFromSupabase();
        showToast('تم تحديث حالة طلب التوفر', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر التحديث', 'error');
      }
      return;
    }
    setStockAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status } : a)));
    showToast('تم تحديث حالة طلب التوفر', 'success');
  };

  const recordInStoreSale = async (payload: {
    variantId: string;
    quantity: number;
    unitPrice?: number;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  }): Promise<Order | null> => {
    let matchedProduct: Product | undefined;
    let matchedVariantName = '';
    let matchedSize = '';
    for (const p of products) {
      const v = p.variants?.find((item) => item.id === payload.variantId);
      if (v) {
        matchedProduct = p;
        matchedVariantName = v.colorName || 'أسود';
        matchedSize = v.sizeLabel || '';
        break;
      }
    }

    const effectiveUnitPrice =
      typeof payload.unitPrice === 'number' && payload.unitPrice > 0
        ? Math.round(payload.unitPrice)
        : matchedProduct?.price || 0;

    if (isSupabaseEnabled) {
      try {
        const order = await recordInStoreSaleInDb({
          ...payload,
          unitPrice: effectiveUnitPrice > 0 ? effectiveUnitPrice : undefined,
          defaultUnitPrice: matchedProduct?.price,
        });
        await hydrateFromSupabase();
        const enrichedOrder: Order =
          order.items.length > 0 || !matchedProduct
            ? order
            : {
                ...order,
                items: [
                  {
                    productId: matchedProduct.id,
                    productName: matchedProduct.name,
                    colorName: matchedVariantName,
                    size: matchedSize || undefined,
                    quantity: payload.quantity,
                    unitPrice: effectiveUnitPrice,
                    image: matchedProduct.images[0],
                  },
                ],
              };
        showToast(`تم تثبيت البيع المباشر (${order.orderNumber}) وخصم المخزون`, 'success');
        return enrichedOrder;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تثبيت البيع المباشر', 'error');
        return null;
      }
    }

    if (!matchedProduct) return null;

    const saleOrder: Order = {
      id: `pos-${Date.now()}`,
      orderNumber: `POS-${Math.floor(1000 + Math.random() * 8999)}`,
      channel: 'in_store',
      customerName: payload.customerName?.trim() || 'زبونة المحل',
      customerPhone: payload.customerPhone?.trim() || '—',
      city: 'حلب',
      address: storeSettings.officialPickupAddress,
      notes: payload.notes || 'بيع مباشر داخل المحل',
      items: [
        {
          productId: matchedProduct.id,
          productName: matchedProduct.name,
          colorName: matchedVariantName,
          size: matchedSize || undefined,
          quantity: payload.quantity,
          unitPrice: effectiveUnitPrice,
          image: matchedProduct.images[0],
        },
      ],
      totalAmount: effectiveUnitPrice * payload.quantity,
      status: 'delivered',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      createdAtIso: new Date().toISOString(),
    };
    setOrders((prev) => [saleOrder, ...prev]);
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== matchedProduct!.id) return p;
        const nextVars = p.variants?.map((v) =>
          v.id === payload.variantId
            ? {
                ...v,
                stockQuantity: Math.max(0, v.stockQuantity - payload.quantity),
                availableQuantity: Math.max(0, v.availableQuantity - payload.quantity),
              }
            : v
        );
        return {
          ...p,
          variants: nextVars,
          stock: Math.max(0, p.stock - payload.quantity),
        };
      })
    );
    setInventoryMovements((prev) => [
      {
        id: `mov-${Date.now()}`,
        productId: matchedProduct!.id,
        variantId: payload.variantId,
        movementType: 'in_store_sale',
        quantityDelta: -payload.quantity,
        unitPriceSyp: effectiveUnitPrice,
        productNameSnapshot: matchedProduct!.name,
        variantLabelSnapshot: `${matchedVariantName}${matchedSize ? ` · ${matchedSize}` : ''}`,
        note: `بيع مباشر في المحل — فاتورة ${saleOrder.orderNumber}`,
        createdAt: saleOrder.createdAt,
      },
      ...prev,
    ]);
    showToast(`تم تثبيت البيع المباشر (${saleOrder.orderNumber})`, 'success');
    return saleOrder;
  };

  const addProduct = async (product: Product) => {
    if (isSupabaseEnabled) {
      try {
        await createProductInDb(product);
        await hydrateFromSupabase();
        showToast(`تمت إضافة المنتج "${product.name}" بنجاح`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إضافة المنتج', 'error');
      }
      return;
    }
    setProducts((prev) => [product, ...prev]);
    showToast(`تمت إضافة المنتج "${product.name}" بنجاح`, 'success');
  };

  const createProductMatrix = async (input: ProductMatrixInput): Promise<boolean> => {
    if (isSupabaseEnabled) {
      try {
        await createProductMatrixInDb(input);
        await hydrateFromSupabase();
        showToast(`تمت إضافة "${input.name}" مع كامل الألوان والمقاسات`, 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ المنتج', 'error');
        return false;
      }
    }

    const cat = categories.find((c) => c.id === input.categoryId) || categories[0];
    const prodId = `pic-${Date.now()}`;
    const baseColors = input.colors.map((c, idx) => ({
      id: `col-${prodId}-${idx}`,
      name: c.name,
      hex: c.hex,
    }));
    const imageRecords = input.images.map((url, idx) => {
      const linkedIdx = input.imageColorIndices?.[idx];
      const linkedColorId =
        typeof linkedIdx === 'number' && baseColors[linkedIdx] ? baseColors[linkedIdx].id : null;
      return {
        id: `img-${prodId}-${idx}`,
        url,
        colorId: linkedColorId,
        isPrimary: idx === 0,
      };
    });
    const colors: ProductColor[] = baseColors.map((c) => ({
      ...c,
      imageUrl: imageRecords.find((img) => img.colorId === c.id)?.url,
    }));
    const variants = input.matrix.map((cell, idx) => ({
      id: `var-${prodId}-${idx}`,
      productId: prodId,
      colorId: colors[cell.colorIndex]?.id || colors[0].id,
      colorName: colors[cell.colorIndex]?.name || colors[0].name,
      colorHex: colors[cell.colorIndex]?.hex || colors[0].hex,
      sizeId: cell.sizeLabel ? `sz-${cell.sizeLabel}` : null,
      sizeLabel: cell.sizeLabel || null,
      stockQuantity: cell.stockQuantity,
      reservedQuantity: 0,
      availableQuantity: cell.stockQuantity,
    }));
    const total = variants.reduce((s, v) => s + v.availableQuantity, 0);
    const newProd: Product = {
      id: prodId,
      sku: input.sku,
      name: input.name,
      description: input.description,
      price: input.price,
      oldPrice: input.oldPrice,
      material: input.material,
      images: input.images,
      imageRecords,
      categoryId: cat.id,
      categorySlug: cat.slug,
      categoryName: cat.name,
      additionalCategoryIds: (() => {
        const extra = getUniqueAdditionalCategoryIds(cat.id, input.additionalCategoryIds);
        return extra.length > 0 ? extra : undefined;
      })(),
      group: cat.group,
      colors,
      sizes: input.sizes,
      variants,
      stock: total,
      isNew: true,
      isBestSeller: Boolean(input.isBestSeller),
    };
    setProducts((prev) => [newProd, ...prev]);
    showToast(`تمت إضافة "${input.name}" بنجاح`, 'success');
    return true;
  };

  const updateProduct = async (product: Product) => {
    if (isSupabaseEnabled) {
      try {
        await updateProductInDb(product);
        await hydrateFromSupabase();
        showToast(`تم تحديث بيانات "${product.name}"`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث بيانات المنتج', 'error');
      }
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === product.id ? product : p)));
    showToast(`تم تحديث بيانات "${product.name}"`, 'success');
  };

  const adjustProductStock = async (productId: string, delta: number) => {
    if (isSupabaseEnabled) {
      try {
        await adjustProductStockInDb(productId, delta);
        await hydrateFromSupabase();
        showToast('تم تحديث المخزون بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث المخزون', 'error');
      }
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      )
    );
    showToast('تم تحديث كمية المخزون', 'success');
  };

  const updateVariantStock = async (variantId: string, stockQuantity: number) => {
    if (isSupabaseEnabled) {
      try {
        await updateVariantStockInDb(variantId, stockQuantity);
        await hydrateFromSupabase();
        showToast('تم تحديث مخزون المقاس/اللون بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث مخزون المتغير', 'error');
      }
      return;
    }
    setProducts((prev) =>
      prev.map((p) => {
        if (!p.variants?.some((v) => v.id === variantId)) return p;
        const nextVariants = p.variants.map((v) =>
          v.id === variantId
            ? {
                ...v,
                stockQuantity,
                availableQuantity: Math.max(0, stockQuantity - v.reservedQuantity),
              }
            : v
        );
        return {
          ...p,
          variants: nextVariants,
          stock: nextVariants.reduce((sum, v) => sum + v.availableQuantity, 0),
        };
      })
    );
    showToast('تم تحديث مخزون المقاس/اللون بنجاح', 'success');
  };

  const saveProductVariants = async (
    productId: string,
    entries: Array<{ colorId: string; sizeLabel?: string; stockQuantity: number }>
  ): Promise<boolean> => {
    if (isSupabaseEnabled) {
      try {
        await saveProductVariantsInDb(productId, entries);
        await hydrateFromSupabase();
        showToast('تم حفظ تعديلات النمر والكميات بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ النمر والكميات', 'error');
        return false;
      }
    }

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const nextVariants = [...(p.variants || [])];
        for (const entry of entries) {
          const cleanSize = entry.sizeLabel?.trim() || null;
          const color = p.colors.find((c) => c.id === entry.colorId);
          if (!color) continue;
          const existingIdx = nextVariants.findIndex(
            (v) => v.colorId === entry.colorId && (cleanSize ? v.sizeLabel === cleanSize : !v.sizeLabel)
          );
          if (existingIdx >= 0) {
            const existing = nextVariants[existingIdx];
            const safeQty = Math.max(existing.reservedQuantity, Math.max(0, entry.stockQuantity));
            nextVariants[existingIdx] = {
              ...existing,
              stockQuantity: safeQty,
              availableQuantity: Math.max(0, safeQty - existing.reservedQuantity),
            };
          } else {
            const safeQty = Math.max(0, entry.stockQuantity);
            nextVariants.push({
              id: `var-${productId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              productId,
              colorId: color.id,
              colorName: color.name,
              colorHex: color.hex,
              sizeId: cleanSize ? `sz-${cleanSize}` : null,
              sizeLabel: cleanSize,
              stockQuantity: safeQty,
              reservedQuantity: 0,
              availableQuantity: safeQty,
            });
          }
        }
        const sizeSet = new Set<string>(p.sizes || []);
        nextVariants.forEach((v) => {
          if (v.sizeLabel) sizeSet.add(v.sizeLabel);
        });
        const sortedSizes = Array.from(sizeSet).sort(
          (a, b) => Number(a) - Number(b) || a.localeCompare(b)
        );
        const nextSizeStock: Record<string, number> = {};
        sortedSizes.forEach((sz) => {
          nextSizeStock[sz] = nextVariants
            .filter((v) => v.sizeLabel === sz)
            .reduce((sum, v) => sum + v.availableQuantity, 0);
        });
        return {
          ...p,
          sizes: sortedSizes.length > 0 ? sortedSizes : undefined,
          sizeStock: sortedSizes.length > 0 ? nextSizeStock : undefined,
          variants: nextVariants,
          stock: nextVariants.reduce((sum, v) => sum + v.availableQuantity, 0),
        };
      })
    );
    showToast('تم حفظ تعديلات النمر والكميات بنجاح', 'success');
    return true;
  };

  const addProductColor = async (payload: {
    productId: string;
    colorName: string;
    colorHex: string;
    imageUrl?: string;
    initialStock?: number;
  }) => {
    if (isSupabaseEnabled) {
      try {
        await addProductColorInDb(payload);
        await hydrateFromSupabase();
        showToast(`تمت إضافة اللون "${payload.colorName}" بنجاح`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إضافة اللون الجديد', 'error');
      }
      return;
    }

    const newColorId = `col-${Date.now()}`;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== payload.productId) return p;
        return {
          ...p,
          colors: [
            ...p.colors,
            {
              id: newColorId,
              name: payload.colorName,
              hex: payload.colorHex,
              imageUrl: payload.imageUrl,
            },
          ],
          images: payload.imageUrl ? [...p.images, payload.imageUrl] : p.images,
        };
      })
    );
    showToast(`تمت إضافة اللون "${payload.colorName}"`, 'success');
  };

  const addProductImage = async (payload: {
    productId: string;
    imageUrl: string;
    colorId?: string | null;
    isPrimary?: boolean;
  }) => {
    if (isSupabaseEnabled) {
      try {
        await addProductImageInDb(payload);
        await hydrateFromSupabase();
        showToast('تمت إضافة الصورة للمنتج بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إضافة الصورة', 'error');
      }
      return;
    }

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== payload.productId) return p;
        const newRec = {
          id: `img-${Date.now()}`,
          url: payload.imageUrl,
          colorId: payload.colorId || null,
          isPrimary: Boolean(payload.isPrimary),
        };
        const baseRecords =
          p.imageRecords && p.imageRecords.length > 0
            ? p.imageRecords
            : p.images.map((url, idx) => ({
                id: `img-${p.id}-${idx}`,
                url,
                colorId: null,
                isPrimary: idx === 0,
              }));
        const nextRecords = payload.isPrimary
          ? [newRec, ...baseRecords.map((r) => ({ ...r, isPrimary: false }))]
          : [...baseRecords, newRec];
        const nextColors = p.colors.map((c) => ({
          ...c,
          imageUrl: nextRecords.find((r) => r.colorId === c.id)?.url || c.imageUrl,
        }));
        return {
          ...p,
          imageRecords: nextRecords,
          images: nextRecords.map((r) => r.url),
          colors: nextColors,
        };
      })
    );
    showToast('تمت إضافة الصورة للمنتج', 'success');
  };

  const updateProductImageMeta = async (payload: {
    imageId: string;
    productId: string;
    colorId: string | null;
    isPrimary?: boolean;
  }) => {
    if (isSupabaseEnabled) {
      try {
        await updateProductImageMetaInDb(payload);
        await hydrateFromSupabase();
        showToast(
          payload.isPrimary ? 'تم تحديث الصورة الرئيسية وربط اللون بنجاح' : 'تم تحديث ربط الصورة باللون بنجاح',
          'success'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث إعدادات الصورة', 'error');
      }
      return;
    }

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== payload.productId || !p.imageRecords) return p;
        const updatedRecords = p.imageRecords.map((rec) => {
          if (rec.id === payload.imageId) {
            return {
              ...rec,
              colorId: payload.colorId,
              isPrimary: payload.isPrimary !== undefined ? payload.isPrimary : rec.isPrimary,
            };
          }
          return payload.isPrimary ? { ...rec, isPrimary: false } : rec;
        });
        const sortedRecords = [...updatedRecords].sort(
          (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
        );
        return {
          ...p,
          imageRecords: sortedRecords,
          images: sortedRecords.map((r) => r.url),
          colors: p.colors.map((c) => ({
            ...c,
            imageUrl: sortedRecords.find((r) => r.colorId === c.id)?.url,
          })),
        };
      })
    );
    showToast('تم تحديث إعدادات الصورة بنجاح', 'success');
  };

  const deleteProductImage = async (imageId: string, productId?: string) => {
    if (isSupabaseEnabled) {
      try {
        await deleteProductImageInDb(imageId);
        await hydrateFromSupabase();
        showToast('تم حذف الصورة بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف الصورة', 'error');
      }
      return;
    }
    if (!productId) return;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId && p.imageRecords
          ? {
              ...p,
              imageRecords: p.imageRecords.filter((i) => i.id !== imageId),
              images: p.imageRecords.filter((i) => i.id !== imageId).map((i) => i.url),
            }
          : p
      )
    );
  };

  const saveCategory = async (payload: {
    id?: string;
    name: string;
    group: 'shoes' | 'bags';
    description: string;
    sortOrder: number;
    isActive: boolean;
  }) => {
    if (isSupabaseEnabled) {
      try {
        await saveCategoryInDb(payload);
        await hydrateFromSupabase();
        showToast(payload.id ? 'تم تحديث التصنيف بنجاح' : 'تمت إضافة التصنيف الجديد بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ التصنيف', 'error');
      }
      return;
    }

    const groupLabel = payload.group === 'shoes' ? 'أحذية نسائية' : 'حقائب نسائية';
    if (payload.id) {
      setAllCategories((prev) =>
        prev.map((c) =>
          c.id === payload.id
            ? { ...c, ...payload, groupLabel }
            : c
        )
      );
    } else {
      setAllCategories((prev) => [
        ...prev,
        {
          id: `cat-${Date.now()}`,
          slug: `${payload.group}-${Date.now().toString(36)}`,
          name: payload.name,
          group: payload.group,
          groupLabel,
          description: payload.description,
          sortOrder: payload.sortOrder,
          isActive: payload.isActive,
        },
      ]);
    }
    showToast(payload.id ? 'تم تحديث التصنيف بنجاح' : 'تمت إضافة التصنيف الجديد بنجاح', 'success');
  };

  const deleteCategory = async (categoryId: string) => {
    const hasProducts = products.some((p) => p.categoryId === categoryId);
    if (hasProducts) {
      showToast('لا يمكن حذف تصنيف يحتوي على منتجات حالية؛ يمكنك إخفاؤه أو نقل المنتجات أولاً.', 'error');
      return;
    }

    if (isSupabaseEnabled) {
      try {
        await deleteCategoryInDb(categoryId);
        await hydrateFromSupabase();
        showToast('تم حذف التصنيف بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف التصنيف', 'error');
      }
      return;
    }

    setAllCategories((prev) => prev.filter((c) => c.id !== categoryId));
    setProducts((prev) =>
      prev.map((p) => {
        if (!p.additionalCategoryIds?.includes(categoryId)) return p;
        const nextExtra = p.additionalCategoryIds.filter((id) => id !== categoryId);
        return {
          ...p,
          additionalCategoryIds: nextExtra.length > 0 ? nextExtra : undefined,
        };
      })
    );
    showToast('تم حذف التصنيف بنجاح', 'info');
  };

  const deleteProduct = async (productId: string) => {
    if (isSupabaseEnabled) {
      try {
        await deleteProductInDb(productId);
        await hydrateFromSupabase();
        showToast('تم حذف المنتج من الكتالوج', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف المنتج', 'error');
      }
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast('تم حذف المنتج من الكتالوج', 'info');
  };

  const updateOrderStatus = async (orderId: string, status: Order['status']) => {
    if (isSupabaseEnabled) {
      try {
        await updateOrderStatusInDb(orderId, status);
        await hydrateFromSupabase();
        showToast('تم تحديث حالة الطلب', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب', 'error');
      }
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    showToast('تم تحديث حالة الطلب', 'success');
  };

  const updateReservationStatus = async (reservationId: string, status: Reservation['status']) => {
    if (isSupabaseEnabled) {
      try {
        await updateReservationStatusInDb(reservationId, status);
        await hydrateFromSupabase();
        showToast('تم تحديث حالة الحجز', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث حالة الحجز', 'error');
      }
      return;
    }
    setReservations((prev) =>
      prev.map((r) => (r.id === reservationId ? { ...r, status } : r))
    );
    showToast('تم تحديث حالة الحجز', 'success');
  };

  const updateShamCashSettings = async (next: ShamCashSettings) => {
    if (isSupabaseEnabled && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) throw new Error('يرجى تسجيل الدخول بحساب المدير العام');
        const saved = await updateShamCashSettingsInDb(next, uid);
        setShamCashSettings(saved);
        showToast(
          isShamCashConfigured(saved)
            ? 'تم حفظ إعدادات حساب شام كاش بنجاح'
            : 'تم تحديث الإعدادات — حساب شام كاش غير مكتمل حالياً',
          isShamCashConfigured(saved) ? 'success' : 'info'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ إعدادات شام كاش', 'error');
      }
      return;
    }

    const cleaned: ShamCashSettings = {
      accountHolderName: next.accountHolderName.trim(),
      accountNumber: next.accountNumber.trim(),
      qrCodeImage: next.qrCodeImage || '',
      welcomeMessage: next.welcomeMessage.trim(),
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setShamCashSettings(cleaned);
    if (isShamCashConfigured(cleaned)) {
      showToast('تم حفظ إعدادات حساب شام كاش بنجاح', 'success');
    } else {
      showToast('تم تحديث الإعدادات — حساب شام كاش غير مكتمل حالياً', 'info');
    }
  };

  const updateStoreSettings = async (next: StoreSettings) => {
    if (isSupabaseEnabled && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) throw new Error('يرجى تسجيل الدخول بحساب المدير العام');
        const saved = await updateStoreSettingsInDb(next, uid);
        setStoreSettings(saved);
        showToast('تم حفظ بيانات المتجر الرسمية بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ بيانات المتجر', 'error');
      }
      return;
    }

    setStoreSettings({
      ...next,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    });
    showToast('تم حفظ بيانات المتجر الرسمية بنجاح', 'success');
  };

  const updateDeliveryConfig = async (config: DeliveryConfig): Promise<boolean> => {
    const normalized = normalizeDeliveryConfig(config);
    if (isSupabaseEnabled && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) throw new Error('يرجى تسجيل الدخول بحساب المدير العام');
        const saved = await updateDeliveryConfigInDb(normalized, uid);
        setStoreSettings((prev) => ({ ...prev, deliveryConfig: saved }));
        showToast('تم حفظ إعدادات التوصيل والشحن بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حفظ إعدادات التوصيل', 'error');
        return false;
      }
    }

    setStoreSettings((prev) => ({
      ...prev,
      deliveryConfig: normalized,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    }));
    showToast('تم حفظ إعدادات التوصيل والشحن بنجاح', 'success');
    return true;
  };

  const submitTransferProof = async (payload: {
    orderId: string;
    receiptImage?: string;
    senderName?: string;
    senderPhone?: string;
    transactionRef?: string;
  }): Promise<TransferProof | null> => {
    const targetOrder = orders.find((o) => o.id === payload.orderId);
    if (!targetOrder) {
      showToast('تعذر العثور على الطلب المطلوب', 'error');
      return null;
    }
    if (!isShamCashReady) {
      showToast('حساب شام كاش غير مُعد من قِبل الإدارة بعد', 'error');
      return null;
    }
    if (!canSubmitTransferProof(payload)) {
      showToast('يرجى إرفاق صورة الإيصال أو إدخال اسم المحوّل ورقم هاتفه معاً', 'error');
      return null;
    }

    if (isSupabaseEnabled) {
      try {
        await submitTransferProofInDb(payload);
        await hydrateFromSupabase();
        showToast('تم استلام إثبات التحويل، وطلبكِ الآن بانتظار مراجعة الدفع', 'success');
        return transferProofs[0] || null;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إرسال إثبات التحويل', 'error');
        return null;
      }
    }

    const newProof: TransferProof = {
      id: `prf-${Date.now()}`,
      orderId: targetOrder.id,
      orderNumber: targetOrder.orderNumber,
      amountSyp: targetOrder.totalAmount,
      receiptImage: payload.receiptImage || undefined,
      senderName: payload.senderName?.trim() || undefined,
      senderPhone: payload.senderPhone?.trim() || undefined,
      transactionRef: payload.transactionRef?.trim() || undefined,
      submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'pending_review',
    };

    setTransferProofs((prev) => [newProof, ...prev]);
    setOrders((prev) =>
      prev.map((o) => (o.id === targetOrder.id ? { ...o, status: 'payment_review' } : o))
    );
    showToast('تم استلام إثبات التحويل، وطلبكِ الآن بانتظار مراجعة الدفع', 'success');
    return newProof;
  };

  const approveTransferProof = async (proofId: string) => {
    const target = transferProofs.find((p) => p.id === proofId);
    if (!target) return;

    if (isSupabaseEnabled) {
      try {
        await reviewTransferProofInDb(proofId, 'approve');
        await hydrateFromSupabase();
        showToast(`تم تأكيد وصول المبلغ وتحديث الطلب ${target.orderNumber} إلى مدفوع`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تأكيد الدفع', 'error');
      }
      return;
    }

    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setTransferProofs((prev) =>
      prev.map((p) =>
        p.id === proofId
          ? { ...p, status: 'approved', reviewedAt: now, rejectionReason: undefined }
          : p
      )
    );
    setOrders((prev) =>
      prev.map((o) => (o.id === target.orderId ? { ...o, status: 'paid' } : o))
    );
    const paidOrder = orders.find((o) => o.id === target.orderId);
    if (paidOrder && paidOrder.status !== 'paid' && paidOrder.status !== 'confirmed' && paidOrder.status !== 'shipping' && paidOrder.status !== 'delivered') {
      setProducts((prev) =>
        prev.map((p) => {
          const orderedItems = paidOrder.items.filter((i) => i.productId === p.id);
          if (orderedItems.length === 0) return p;
          const totalQty = orderedItems.reduce((sum, i) => sum + i.quantity, 0);
          const nextSizeStock = p.sizeStock ? { ...p.sizeStock } : undefined;
          if (nextSizeStock) {
            for (const i of orderedItems) {
              if (i.size && nextSizeStock[i.size] !== undefined) {
                nextSizeStock[i.size] = Math.max(0, nextSizeStock[i.size] - i.quantity);
              }
            }
          }
          return {
            ...p,
            stock: Math.max(0, p.stock - totalQty),
            sizeStock: nextSizeStock,
          };
        })
      );
    }
    showToast(`تم تأكيد وصول المبلغ وتحديث الطلب ${target.orderNumber} إلى مدفوع`, 'success');
  };

  const rejectTransferProof = async (proofId: string, reason: string) => {
    const cleanReason = reason.trim();
    if (!cleanReason) {
      showToast('يرجى كتابة سبب رفض الإثبات', 'error');
      return;
    }
    const target = transferProofs.find((p) => p.id === proofId);
    if (!target) return;

    if (isSupabaseEnabled) {
      try {
        await reviewTransferProofInDb(proofId, 'reject', cleanReason);
        await hydrateFromSupabase();
        showToast(`تم رفض إثبات التحويل للطلب ${target.orderNumber}`, 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر رفض الإثبات', 'error');
      }
      return;
    }

    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setTransferProofs((prev) =>
      prev.map((p) =>
        p.id === proofId
          ? { ...p, status: 'rejected', reviewedAt: now, rejectionReason: cleanReason }
          : p
      )
    );
    setOrders((prev) =>
      prev.map((o) =>
        o.id === target.orderId ? { ...o, status: 'payment_rejected' } : o
      )
    );
    showToast(`تم رفض إثبات التحويل للطلب ${target.orderNumber}`, 'info');
  };

  const assignStaffByEmail = async (payload: {
    email: string;
    role: AdminRole;
    fullName?: string;
    phone?: string;
  }): Promise<boolean> => {
    if (isSupabaseEnabled) {
      try {
        const assigned = await assignStaffByEmailInDb(payload);
        await hydrateFromSupabase();
        showToast(
          assigned.userId
            ? `تمت ترقية ${assigned.fullName} إلى ${assigned.role === 'manager' ? 'مدير عام' : 'مشرف'} بنجاح`
            : `تم تسجيل ${assigned.email} في الفريق وسيتفعل تلقائياً عند دخوله`,
          'success'
        );
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعيين المشرف', 'error');
        return false;
      }
    }

    const cleanEmail = payload.email.trim().toLowerCase();
    setStaffMembers((prev) => {
      const exists = prev.find((m) => m.email.toLowerCase() === cleanEmail);
      if (exists) {
        return prev.map((m) =>
          m.email.toLowerCase() === cleanEmail
            ? { ...m, role: payload.role, active: true }
            : m
        );
      }
      return [
        {
          id: `stf-${Date.now()}`,
          fullName: payload.fullName?.trim() || cleanEmail.split('@')[0],
          email: cleanEmail,
          phone: payload.phone?.trim() || '—',
          role: payload.role,
          active: true,
          lastActive: 'مضاف حديثاً',
        },
        ...prev,
      ];
    });
    showToast('تمت ترقية الحساب إلى فريق الإدارة بنجاح', 'success');
    return true;
  };

  const updateStaffRole = async (staffId: string, role: AdminRole) => {
    if (isSupabaseEnabled) {
      try {
        await updateStaffRoleInDb(staffId, role);
        await hydrateFromSupabase();
        showToast('تم تعديل الصلاحية بنجاح', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل الدور', 'error');
      }
      return;
    }
    setStaffMembers((prev) => prev.map((m) => (m.id === staffId ? { ...m, role } : m)));
    showToast('تم تعديل الصلاحية بنجاح', 'success');
  };

  const addStaffMember = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    role: AdminRole;
  }) => {
    if (isSupabaseEnabled && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (!uid) throw new Error('يرجى تسجيل الدخول بحساب المدير العام');
        await addStaffInDb({ ...payload, createdBy: uid });
        await hydrateFromSupabase();
        showToast(`تمت إضافة ${payload.fullName} إلى فريق الإدارة`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر إضافة المشرف', 'error');
      }
      return;
    }

    const created: AdminStaffMember = {
      id: `stf-${Date.now()}`,
      fullName: payload.fullName.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim() || '—',
      role: payload.role,
      active: true,
      lastActive: 'مضاف حديثاً',
    };
    setStaffMembers((prev) => [created, ...prev]);
    showToast(`تمت إضافة ${created.fullName} إلى فريق الإدارة`, 'success');
  };

  const toggleStaffActive = async (id: string) => {
    const target = staffMembers.find((m) => m.id === id);
    if (!target) return;

    if (isSupabaseEnabled) {
      try {
        await toggleStaffActiveInDb(id, !target.active);
        await hydrateFromSupabase();
        showToast('تم تحديث حالة حساب المشرف', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تحديث حالة المشرف', 'error');
      }
      return;
    }

    setStaffMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, active: !m.active } : m))
    );
    showToast('تم تحديث حالة حساب المشرف', 'info');
  };

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    if (isSupabaseEnabled) {
      await markStaffNotificationReadInDb(id);
    }
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (isSupabaseEnabled) {
      await markAllNotificationsReadInDb('staff', user?.id);
    }
    showToast('تم تعليم جميع إشعارات الإدارة كمقروءة', 'success');
  };

  const deleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (isSupabaseEnabled) {
      await deleteNotificationInDb(id);
    }
  };

  const clearReadNotifications = async () => {
    setNotifications((prev) => prev.filter((n) => !n.isRead));
    if (isSupabaseEnabled) {
      await clearReadNotificationsInDb('staff', user?.id);
    }
    showToast('تم حذف الإشعارات المقروءة', 'info');
  };

  const markCustomerNotificationRead = async (id: string) => {
    setCustomerNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    if (isSupabaseEnabled) {
      await markStaffNotificationReadInDb(id);
    }
  };

  const markAllCustomerNotificationsRead = async () => {
    setCustomerNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (isSupabaseEnabled) {
      await markAllNotificationsReadInDb('customer', user?.id);
    }
    showToast('تم تعليم جميع إشعاراتكِ كمقروءة', 'success');
  };

  const deleteCustomerNotification = async (id: string) => {
    setCustomerNotifications((prev) => prev.filter((n) => n.id !== id));
    if (isSupabaseEnabled) {
      await deleteNotificationInDb(id);
    }
  };

  const clearReadCustomerNotifications = async () => {
    setCustomerNotifications((prev) => prev.filter((n) => !n.isRead));
    if (isSupabaseEnabled) {
      await clearReadNotificationsInDb('customer', user?.id);
    }
    showToast('تم حذف الإشعارات المقروءة', 'info');
  };

  const requireManagerRole = (): boolean => {
    if (isSupabaseEnabled && staffRole !== 'manager') {
      showToast('هذا الإجراء متاح للمدير العام فقط', 'error');
      return false;
    }
    return true;
  };

  const updateOrderDetails = async (payload: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    city: string;
    address: string;
    notes: string;
    totalAmount: number;
    status?: Order['status'];
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        const existing = orders.find((o) => o.id === payload.orderId);
        await adminUpdateOrderDetailsInDb(payload);
        if (payload.status && existing && payload.status !== existing.status) {
          await updateOrderStatusInDb(payload.orderId, payload.status);
        }
        await hydrateFromSupabase();
        showToast('تم تحديث بيانات الطلب بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل الطلب', 'error');
        return false;
      }
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === payload.orderId
          ? {
              ...o,
              customerName: payload.customerName,
              customerPhone: payload.customerPhone,
              city: payload.city,
              address: payload.address,
              notes: payload.notes,
              totalAmount: payload.totalAmount,
              status: payload.status || o.status,
            }
          : o
      )
    );
    showToast('تم تحديث بيانات الطلب بنجاح', 'success');
    return true;
  };

  const deleteOrder = async (orderId: string, restoreStock = false) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteOrderInDb(orderId, restoreStock);
        await hydrateFromSupabase();
        showToast('تم حذف الطلب بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف الطلب', 'error');
      }
      return;
    }
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setTransferProofs((prev) => prev.filter((p) => p.orderId !== orderId));
    showToast('تم حذف الطلب بنجاح', 'info');
  };

  const updateTransferProofDetails = async (payload: {
    proofId: string;
    amountSyp: number;
    senderName?: string;
    senderPhone?: string;
    transactionRef?: string;
    rejectionReason?: string;
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateTransferProofInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تعديل بيانات التحويل بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل بيانات التحويل', 'error');
        return false;
      }
    }
    setTransferProofs((prev) =>
      prev.map((p) =>
        p.id === payload.proofId
          ? {
              ...p,
              amountSyp: payload.amountSyp,
              senderName: payload.senderName || undefined,
              senderPhone: payload.senderPhone || undefined,
              transactionRef: payload.transactionRef || undefined,
              rejectionReason: payload.rejectionReason || undefined,
            }
          : p
      )
    );
    showToast('تم تعديل بيانات التحويل بنجاح', 'success');
    return true;
  };

  const deleteTransferProof = async (proofId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteTransferProofInDb(proofId);
        await hydrateFromSupabase();
        showToast('تم حذف إثبات التحويل بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف إثبات التحويل', 'error');
      }
      return;
    }
    setTransferProofs((prev) => prev.filter((p) => p.id !== proofId));
    showToast('تم حذف إثبات التحويل بنجاح', 'info');
  };

  const updateReservationDetails = async (payload: {
    reservationId: string;
    customerName: string;
    customerPhone: string;
    pickupBranch: string;
    status?: Reservation['status'];
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        const existing = reservations.find((r) => r.id === payload.reservationId);
        await adminUpdateReservationDetailsInDb(payload);
        if (payload.status && existing && payload.status !== existing.status) {
          await updateReservationStatusInDb(payload.reservationId, payload.status);
        }
        await hydrateFromSupabase();
        showToast('تم تعديل بيانات الحجز بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل الحجز', 'error');
        return false;
      }
    }
    setReservations((prev) =>
      prev.map((r) =>
        r.id === payload.reservationId
          ? {
              ...r,
              customerName: payload.customerName,
              customerPhone: payload.customerPhone,
              pickupBranch: payload.pickupBranch,
              status: payload.status || r.status,
            }
          : r
      )
    );
    showToast('تم تعديل بيانات الحجز بنجاح', 'success');
    return true;
  };

  const deleteReservation = async (reservationId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteReservationInDb(reservationId);
        await hydrateFromSupabase();
        showToast('تم حذف الحجز بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف الحجز', 'error');
      }
      return;
    }
    setReservations((prev) => prev.filter((r) => r.id !== reservationId));
    showToast('تم حذف الحجز بنجاح', 'info');
  };

  const updateProductColor = async (payload: {
    productId: string;
    colorId: string;
    name: string;
    hex: string;
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateProductColorInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تحديث اللون بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل اللون', 'error');
        return false;
      }
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === payload.productId
          ? {
              ...p,
              colors: p.colors.map((c) =>
                c.id === payload.colorId ? { ...c, name: payload.name, hex: payload.hex } : c
              ),
              variants: p.variants?.map((v) =>
                v.colorId === payload.colorId
                  ? { ...v, colorName: payload.name, colorHex: payload.hex }
                  : v
              ),
            }
          : p
      )
    );
    showToast('تم تحديث اللون بنجاح', 'success');
    return true;
  };

  const deleteProductColor = async (productId: string, colorId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteProductColorInDb(colorId);
        await hydrateFromSupabase();
        showToast('تم حذف اللون ومتغيراته بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف اللون', 'error');
      }
      return;
    }
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const nextColors = p.colors.filter((c) => c.id !== colorId);
        const nextVariants = (p.variants || []).filter((v) => v.colorId !== colorId);
        return {
          ...p,
          colors: nextColors,
          variants: nextVariants,
          stock: nextVariants.reduce((sum, v) => sum + v.availableQuantity, 0),
        };
      })
    );
    showToast('تم حذف اللون بنجاح', 'info');
  };

  const deleteProductVariant = async (variantId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteProductVariantInDb(variantId);
        await hydrateFromSupabase();
        showToast('تم حذف المقاس من المخزون بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف المقاس', 'error');
      }
      return;
    }
    setProducts((prev) =>
      prev.map((p) => {
        if (!p.variants?.some((v) => v.id === variantId)) return p;
        const nextVariants = p.variants.filter((v) => v.id !== variantId);
        return {
          ...p,
          variants: nextVariants,
          stock: nextVariants.reduce((sum, v) => sum + v.availableQuantity, 0),
        };
      })
    );
    showToast('تم حذف المقاس من المخزون بنجاح', 'info');
  };

  const updateInventoryMovement = async (payload: {
    movementId: string;
    movementType: InventoryMovementType;
    quantityDelta: number;
    unitPriceSyp: number;
    note: string;
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateInventoryMovementInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تحديث سجل حركة المخزون بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل سجل المخزون', 'error');
        return false;
      }
    }
    setInventoryMovements((prev) =>
      prev.map((m) =>
        m.id === payload.movementId
          ? {
              ...m,
              movementType: payload.movementType,
              quantityDelta: payload.quantityDelta,
              unitPriceSyp: payload.unitPriceSyp,
              note: payload.note,
            }
          : m
      )
    );
    showToast('تم تحديث سجل حركة المخزون بنجاح', 'success');
    return true;
  };

  const deleteInventoryMovement = async (movementId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteInventoryMovementInDb(movementId);
        await hydrateFromSupabase();
        showToast('تم حذف سجل حركة المخزون', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف سجل المخزون', 'error');
      }
      return;
    }
    setInventoryMovements((prev) => prev.filter((m) => m.id !== movementId));
    showToast('تم حذف سجل حركة المخزون', 'info');
  };

  const updateCustomerProfile = async (payload: {
    userId: string;
    fullName: string;
    phone: string;
    city: string;
    address?: string;
    preferredSize?: string;
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateCustomerProfileInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تعديل بيانات العميلة بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل بيانات العميلة', 'error');
        return false;
      }
    }
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === payload.userId
          ? {
              ...c,
              fullName: payload.fullName,
              phone: payload.phone,
              city: payload.city,
              address: payload.address,
              preferredSize: payload.preferredSize,
            }
          : c
      )
    );
    showToast('تم تعديل بيانات العميلة بنجاح', 'success');
    return true;
  };

  const deleteCustomerProfile = async (userId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteCustomerProfileInDb(userId);
        await hydrateFromSupabase();
        showToast('تم حذف ملف العميلة وسجلاتها المرتبطة', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف ملف العميلة', 'error');
      }
      return;
    }
    setCustomers((prev) => prev.filter((c) => c.id !== userId));
    showToast('تم حذف ملف العميلة بنجاح', 'info');
  };

  const updateStaffMember = async (payload: {
    staffId: string;
    fullName: string;
    phone: string;
    role: AdminRole;
    active: boolean;
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateStaffMemberInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تعديل بيانات العضو الإداري بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل العضو الإداري', 'error');
        return false;
      }
    }
    setStaffMembers((prev) =>
      prev.map((m) =>
        m.id === payload.staffId
          ? {
              ...m,
              fullName: payload.fullName,
              phone: payload.phone,
              role: payload.role,
              active: payload.active,
            }
          : m
      )
    );
    showToast('تم تعديل بيانات العضو الإداري بنجاح', 'success');
    return true;
  };

  const deleteStaffMember = async (staffId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteStaffMemberInDb(staffId);
        await hydrateFromSupabase();
        showToast('تم حذف العضو من فريق الإدارة', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف العضو الإداري', 'error');
      }
      return;
    }
    setStaffMembers((prev) => prev.filter((m) => m.id !== staffId));
    showToast('تم حذف العضو من فريق الإدارة', 'info');
  };

  const clearAllNotifications = async () => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminClearAllStaffNotificationsInDb();
        await hydrateFromSupabase();
        showToast('تم حذف جميع الإشعارات الإدارية', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف جميع الإشعارات', 'error');
      }
      return;
    }
    setNotifications([]);
    showToast('تم حذف جميع الإشعارات الإدارية', 'info');
  };

  const deleteAuditLog = async (logId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteAuditLogInDb(logId);
        await hydrateFromSupabase();
        showToast('تم حذف سجل الرقابة المحدد', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف سجل الرقابة', 'error');
      }
      return;
    }
    setAuditLogs((prev) => prev.filter((l) => l.id !== logId));
    showToast('تم حذف سجل الرقابة المحدد', 'info');
  };

  const clearAuditLogs = async () => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminClearAuditLogsInDb();
        await hydrateFromSupabase();
        showToast('تم مسح سجل الرقابة الإدارية بنجاح', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر مسح سجل الرقابة', 'error');
      }
      return;
    }
    setAuditLogs([]);
    showToast('تم مسح سجل الرقابة الإدارية بنجاح', 'info');
  };

  const updateStockAlertDetails = async (payload: {
    alertId: string;
    contactPhone: string;
    sizeLabel: string;
    status: StockAlert['status'];
  }): Promise<boolean> => {
    if (!requireManagerRole()) return false;
    if (isSupabaseEnabled) {
      try {
        await adminUpdateStockAlertInDb(payload);
        await hydrateFromSupabase();
        showToast('تم تحديث طلب التنبيه بنجاح', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر تعديل طلب التنبيه', 'error');
        return false;
      }
    }
    setStockAlerts((prev) =>
      prev.map((a) =>
        a.id === payload.alertId
          ? {
              ...a,
              contactPhone: payload.contactPhone,
              sizeLabel: payload.sizeLabel,
              status: payload.status,
            }
          : a
      )
    );
    showToast('تم تحديث طلب التنبيه بنجاح', 'success');
    return true;
  };

  const deleteStockAlert = async (alertId: string) => {
    if (!requireManagerRole()) return;
    if (isSupabaseEnabled) {
      try {
        await adminDeleteStockAlertInDb(alertId);
        await hydrateFromSupabase();
        showToast('تم حذف طلب التنبيه', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذر حذف طلب التنبيه', 'error');
      }
      return;
    }
    setStockAlerts((prev) => prev.filter((a) => a.id !== alertId));
    showToast('تم حذف طلب التنبيه', 'info');
  };

  const canAccessAdmin = isSupabaseEnabled
    ? staffRole === 'manager' || staffRole === 'supervisor'
    : true;

  const bestSellerSales = useMemo<Record<string, number>>(() => {
    if (isSupabaseEnabled) {
      return remoteBestSellerSales;
    }
    const counts: Record<string, number> = {};
    for (const ord of orders) {
      if (ord.status === 'paid' || ord.status === 'confirmed' || ord.status === 'shipping' || ord.status === 'delivered') {
        for (const item of ord.items) {
          if (item.productId) {
            counts[item.productId] = (counts[item.productId] ?? 0) + Math.max(0, item.quantity);
          }
        }
      }
    }
    return counts;
  }, [isSupabaseEnabled, remoteBestSellerSales, orders]);

  return (
    <StoreContext.Provider
      value={{
        isSupabaseEnabled,
        isAuthLoading,
        canAccessAdmin,
        serverClockOffsetMs,
        products,
        bestSellerSales,
        categories,
        allCategories,
        cart,
        isCartOpen,
        setIsCartOpen,
        favorites,
        user,
        staffRole,
        orders,
        reservations,
        customers,
        staffMembers,
        notifications,
        customerNotifications,
        auditLogs,
        stockAlerts,
        inventoryMovements,
        notificationSoundEnabled,
        toggleNotificationSound,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearReadNotifications,
        markCustomerNotificationRead,
        markAllCustomerNotificationsRead,
        deleteCustomerNotification,
        clearReadCustomerNotifications,
        requestBrowserNotifications,
        toasts,
        showToast,
        dismissToast,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleFavorite,
        isFavorite,
        loginSession,
        loginWithPassword,
        registerWithPassword,
        requestPasswordReset,
        isPasswordRecovery,
        updatePassword,
        updateProfile,
        logoutSession,
        createOrderRequest,
        createOrderFromReservation,
        createReservationRequest,
        cancelReservation,
        submitStockAlert,
        updateStockAlertStatus,
        updateStockAlertDetails,
        deleteStockAlert,
        recordInStoreSale,
        addProduct,
        createProductMatrix,
        updateProduct,
        adjustProductStock,
        updateVariantStock,
        deleteProductVariant,
        saveProductVariants,
        addProductColor,
        updateProductColor,
        deleteProductColor,
        updateInventoryMovement,
        deleteInventoryMovement,
        addProductImage,
        updateProductImageMeta,
        deleteProductImage,
        deleteProduct,
        saveCategory,
        deleteCategory,
        updateOrderStatus,
        updateOrderDetails,
        deleteOrder,
        updateReservationStatus,
        updateReservationDetails,
        deleteReservation,
        shamCashSettings,
        isShamCashReady,
        updateShamCashSettings,
        storeSettings,
        updateStoreSettings,
        updateDeliveryConfig,
        transferProofs,
        submitTransferProof,
        approveTransferProof,
        rejectTransferProof,
        updateTransferProofDetails,
        deleteTransferProof,
        updateCustomerProfile,
        deleteCustomerProfile,
        addStaffMember,
        assignStaffByEmail,
        updateStaffRole,
        updateStaffMember,
        deleteStaffMember,
        toggleStaffActive,
        clearAllNotifications,
        deleteAuditLog,
        clearAuditLogs,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
