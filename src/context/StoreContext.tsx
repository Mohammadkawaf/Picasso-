import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AdminNotification,
  AdminRole,
  AdminStaffMember,
  CartItem,
  Category,
  CustomerSummary,
  Order,
  Product,
  ProductColor,
  Reservation,
  ShamCashSettings,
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
  EMPTY_SHAMCASH_SETTINGS,
  RESERVATION_DURATION_HOURS,
  STORE_OFFICIAL_ADDRESS,
  canSubmitTransferProof,
  computeReservationExpiry,
  isProductSizeAvailable,
  isShamCashConfigured,
} from '../config/storeConfig';
import { isSupabaseEnabled, supabase } from '../lib/supabase';
import {
  addStaffInDb,
  adjustProductStockInDb,
  cancelReservationInDb,
  createOrderInDb,
  createProductInDb,
  createReservationInDb,
  deleteProductInDb,
  ensureSupabaseSession,
  fetchCategoriesFromDb,
  fetchCurrentStaffRoleFromDb,
  fetchCustomersForAdmin,
  fetchFavoritesFromDb,
  fetchOrdersFromDb,
  fetchProductsFromDb,
  fetchProfileFromDb,
  fetchReservationsFromDb,
  fetchServerNowFromDb,
  fetchShamCashSettingsFromDb,
  fetchStaffForAdmin,
  fetchStaffNotificationsFromDb,
  fetchTransferProofsFromDb,
  markStaffNotificationReadInDb,
  releaseExpiredReservationsInDb,
  reviewTransferProofInDb,
  submitTransferProofInDb,
  toggleFavoriteInDb,
  toggleStaffActiveInDb,
  updateOrderStatusInDb,
  updateProductInDb,
  updateProfileInDb,
  updateReservationStatusInDb,
  updateShamCashSettingsInDb,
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
  categories: Category[];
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
  markNotificationRead: (id: string) => Promise<void> | void;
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
  loginWithPassword: (email: string, password: string) => Promise<boolean>;
  registerWithPassword: (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<'signed_in' | 'confirm_email' | 'error'>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void> | void;
  logoutSession: () => Promise<void> | void;
  createOrderRequest: (payload: {
    customerName: string;
    customerPhone: string;
    city: string;
    address: string;
    notes?: string;
    items: CartItem[];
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
  addProduct: (product: Product) => Promise<void> | void;
  updateProduct: (product: Product) => Promise<void> | void;
  adjustProductStock: (productId: string, delta: number) => Promise<void> | void;
  deleteProduct: (productId: string) => Promise<void> | void;
  updateOrderStatus: (orderId: string, status: Order['status']) => Promise<void> | void;
  updateReservationStatus: (reservationId: string, status: Reservation['status']) => Promise<void> | void;
  shamCashSettings: ShamCashSettings;
  isShamCashReady: boolean;
  updateShamCashSettings: (settings: ShamCashSettings) => Promise<void> | void;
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
  addStaffMember: (payload: {
    fullName: string;
    email: string;
    phone: string;
    role: AdminRole;
  }) => Promise<void> | void;
  toggleStaffActive: (id: string) => Promise<void> | void;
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
  const [categories, setCategories] = useState<Category[]>(CATEGORIES);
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
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [shamCashSettings, setShamCashSettings] = useState<ShamCashSettings>(() =>
    isSupabaseEnabled
      ? EMPTY_SHAMCASH_SETTINGS
      : readStorage('picasso_shamcash_settings_v1', EMPTY_SHAMCASH_SETTINGS)
  );
  const [transferProofs, setTransferProofs] = useState<TransferProof[]>(() =>
    isSupabaseEnabled ? [] : readStorage('picasso_transfer_proofs_v1', [])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
    writeStorage('picasso_transfer_proofs_v1', transferProofs);
  }, [products, favorites, user, orders, reservations, shamCashSettings, transferProofs]);

  const hydrateFromSupabase = useCallback(async () => {
    if (!isSupabaseEnabled || !supabase) {
      setIsAuthLoading(false);
      return;
    }

    try {
      await releaseExpiredReservationsInDb();

      const [cats, prods, settings, serverNowMs] = await Promise.all([
        fetchCategoriesFromDb(),
        fetchProductsFromDb(),
        fetchShamCashSettingsFromDb(),
        fetchServerNowFromDb(),
      ]);

      if (serverNowMs !== null) {
        setServerClockOffsetMs(serverNowMs - Date.now());
      }
      if (cats.length > 0) setCategories(cats);
      if (prods.length > 0) setProducts(prods);
      setShamCashSettings(settings);

      const { data: sessionData } = await supabase.auth.getSession();
      const authUser = sessionData.session?.user;

      if (!authUser || authUser.is_anonymous) {
        setUser(null);
        setStaffRole(null);
        setFavorites([]);
        setOrders([]);
        setReservations([]);
        setTransferProofs([]);
        setCustomers([]);
        setStaffMembers([]);
        setNotifications([]);
        return;
      }

      const [profile, role, favs, ords, resvs, proofs] = await Promise.all([
        fetchProfileFromDb(authUser.id),
        fetchCurrentStaffRoleFromDb(authUser.id),
        fetchFavoritesFromDb(authUser.id),
        fetchOrdersFromDb(),
        fetchReservationsFromDb(),
        fetchTransferProofsFromDb(),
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
          city: 'حلب',
        }
      );
      setStaffRole(role);
      setFavorites(favs);
      setOrders(ords);
      setReservations(resvs);
      setTransferProofs(proofs);

      if (role) {
        const [custs, notifs] = await Promise.all([
          fetchCustomersForAdmin(),
          fetchStaffNotificationsFromDb(),
        ]);
        setCustomers(custs);
        setNotifications(notifs);
        if (role === 'manager') {
          const staffList = await fetchStaffForAdmin();
          setStaffMembers(staffList);
        } else {
          setStaffMembers([]);
        }
      } else {
        setCustomers([]);
        setStaffMembers([]);
        setNotifications([]);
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
    } = supabase.auth.onAuthStateChange(() => {
      void hydrateFromSupabase();
    });
    return () => subscription.unsubscribe();
  }, [hydrateFromSupabase]);

  const isShamCashReady = isShamCashConfigured(shamCashSettings);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToCart = (
    product: Product,
    selectedColor: ProductColor,
    selectedSize?: string,
    quantity = 1
  ) => {
    if (!isProductSizeAvailable(product, selectedSize)) {
      showToast('عذراً، هذا المنتج أو المقاس المحدد غير متوفر حالياً', 'error');
      return;
    }
    const itemKey = `${product.id}-${selectedColor.id}-${selectedSize || 'nosize'}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === itemKey);
      if (existing) {
        return prev.map((i) =>
          i.id === itemKey ? { ...i, quantity: Math.min(i.quantity + quantity, product.stock) } : i
        );
      }
      return [...prev, { id: itemKey, product, selectedColor, selectedSize, quantity }];
    });
    showToast(`تمت إضافة "${product.name}" إلى سلة المشتريات`, 'success');
  };

  const updateCartQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === cartItemId
          ? { ...item, quantity: Math.min(quantity, item.product.stock) }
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

  const loginWithPassword = async (email: string, password: string): Promise<boolean> => {
    if (!isSupabaseEnabled || !supabase) {
      const derivedName = email.split('@')[0] || 'عميلة بيكاسو';
      loginSession({
        id: `usr-${Date.now()}`,
        fullName: derivedName,
        email: email.trim(),
        phone: '',
        city: 'حلب',
      });
      return true;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      showToast('البريد الإلكتروني أو كلمة المرور غير صحيحة', 'error');
      return false;
    }
    await hydrateFromSupabase();
    showToast('تم تسجيل الدخول بنجاح', 'success');
    return true;
  };

  const registerWithPassword = async (payload: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<'signed_in' | 'confirm_email' | 'error'> => {
    if (!isSupabaseEnabled || !supabase) {
      loginSession({
        id: `usr-${Date.now()}`,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        city: 'حلب',
      });
      return 'signed_in';
    }

    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          full_name: payload.fullName.trim(),
          phone: payload.phone.trim(),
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
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) {
      showToast(error.message || 'تعذر إرسال رابط الاستعادة', 'error');
      return false;
    }
    showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدكِ', 'success');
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

    const totalAmount = payload.items.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `PIC-2026-${Math.floor(1050 + Math.random() * 8900)}`,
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
    if (!isProductSizeAvailable(payload.product, payload.size)) {
      showToast('عذراً، لا يمكن حجز منتج أو مقاس غير متوفر حالياً', 'error');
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

  const canAccessAdmin = isSupabaseEnabled
    ? staffRole === 'manager' || staffRole === 'supervisor'
    : true;

  return (
    <StoreContext.Provider
      value={{
        isSupabaseEnabled,
        isAuthLoading,
        canAccessAdmin,
        serverClockOffsetMs,
        products,
        categories,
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
        markNotificationRead,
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
        updateProfile,
        logoutSession,
        createOrderRequest,
        createOrderFromReservation,
        createReservationRequest,
        cancelReservation,
        addProduct,
        updateProduct,
        adjustProductStock,
        deleteProduct,
        updateOrderStatus,
        updateReservationStatus,
        shamCashSettings,
        isShamCashReady,
        updateShamCashSettings,
        transferProofs,
        submitTransferProof,
        approveTransferProof,
        rejectTransferProof,
        addStaffMember,
        toggleStaffActive,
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
