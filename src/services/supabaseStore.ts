import { supabase } from '../lib/supabase';
import {
  AdminNotification,
  AdminRole,
  AdminStaffMember,
  CartItem,
  Category,
  CustomerSummary,
  Order,
  OrderStatus,
  Product,
  ProductColor,
  ProductVariant,
  Reservation,
  ReservationStatus,
  ShamCashSettings,
  TransferProof,
  UserProfile,
} from '../types';
import { EMPTY_SHAMCASH_SETTINGS, STORE_OFFICIAL_ADDRESS } from '../config/storeConfig';

// ---------------------------------------------------------------------
// Status Mappers (DB Enum <-> Existing UI Status Types)
// ---------------------------------------------------------------------

const DB_TO_UI_ORDER_STATUS: Record<string, OrderStatus> = {
  awaiting_transfer_proof: 'pending',
  transfer_under_review: 'payment_review',
  payment_confirmed: 'paid',
  payment_rejected: 'payment_rejected',
  preparing: 'confirmed',
  ready_for_pickup: 'shipping',
  completed: 'delivered',
  cancelled: 'cancelled',
};

const UI_TO_DB_ORDER_STATUS: Record<OrderStatus, string> = {
  pending: 'awaiting_transfer_proof',
  payment_review: 'transfer_under_review',
  paid: 'payment_confirmed',
  payment_rejected: 'payment_rejected',
  confirmed: 'preparing',
  shipping: 'ready_for_pickup',
  delivered: 'completed',
  cancelled: 'cancelled',
};

const DB_TO_UI_RES_STATUS: Record<string, ReservationStatus> = {
  active: 'active',
  ready_for_pickup: 'confirmed',
  completed: 'completed',
  expired: 'expired',
  cancelled: 'cancelled',
};

const UI_TO_DB_RES_STATUS: Record<ReservationStatus, string> = {
  active: 'active',
  confirmed: 'ready_for_pickup',
  completed: 'completed',
  expired: 'expired',
  cancelled: 'cancelled',
};

function formatDbTimestamp(iso?: string | null): string {
  if (!iso) return '';
  return iso.slice(0, 16).replace('T', ' ');
}

// ---------------------------------------------------------------------
// Session & Storage Helpers
// ---------------------------------------------------------------------

export async function ensureSupabaseSession(): Promise<string> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }

  // Fallback to anonymous Supabase session so strict auth.uid() RLS stays enforced
  const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously();
  if (anonError || !anonData.user?.id) {
    throw new Error('يرجى تسجيل الدخول للمتابعة');
  }
  return anonData.user.id;
}

export async function uploadDataUrlToBucket(
  bucket: 'product-images' | 'store-assets' | 'transfer-receipts',
  folder: string,
  dataUrl: string
): Promise<{ storagePath: string; publicUrl: string }> {
  if (!supabase) throw new Error('Supabase غير مهيأ');

  // Already an external/public asset URL (not a base64 upload)
  if (!dataUrl.startsWith('data:')) {
    return { storagePath: '', publicUrl: dataUrl };
  }

  const [header, base64Body] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const contentType = mimeMatch?.[1] || 'image/jpeg';
  const ext = contentType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';

  const byteCharacters = atob(base64Body);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i += 1) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: contentType });
  const storagePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, blob, { contentType, upsert: false });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  if (bucket === 'transfer-receipts') {
    const { data: signedData } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, 3600);
    return { storagePath, publicUrl: signedData?.signedUrl || '' };
  }

  const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return { storagePath, publicUrl: pubData.publicUrl };
}

export async function fetchServerNowFromDb(): Promise<number | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('get_server_now');
    if (error || !data) return null;
    const ms = new Date(String(data)).getTime();
    return Number.isNaN(ms) ? null : ms;
  } catch {
    return null;
  }
}

export async function releaseExpiredReservationsInDb(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('release_expired_reservations');
  } catch {
    // Graceful no-op if function hasn't been granted yet
  }
}

export function resolveVariantForSelection(
  product: Product,
  colorId: string,
  size?: string
): ProductVariant | undefined {
  if (!product.variants || product.variants.length === 0) return undefined;
  const exact = product.variants.find(
    (v) =>
      v.colorId === colorId &&
      (size ? v.sizeLabel === size : !v.sizeId)
  );
  if (exact) return exact;
  return product.variants.find((v) => v.colorId === colorId) || product.variants[0];
}

// ---------------------------------------------------------------------
// Catalog Queries
// ---------------------------------------------------------------------

export async function fetchCategoriesFromDb(): Promise<Category[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('categories')
    .select('id, slug, name, group_type, group_label, description')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    group: row.group_type,
    groupLabel: row.group_label,
    description: row.description,
  }));
}

export async function fetchProductsFromDb(): Promise<Product[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select(`
      id,
      sku,
      name,
      description,
      price,
      old_price,
      material,
      is_new,
      is_best_seller,
      category_id,
      categories ( id, slug, name, group_type ),
      product_images ( public_url, sort_order, is_primary ),
      product_colors ( id, name, hex, sort_order ),
      product_sizes ( id, size_label, sort_order ),
      product_variants ( id, product_id, color_id, size_id, stock_quantity, reserved_quantity, is_active )
    `)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error || !data) return [];

  return data.map((row: Record<string, unknown>) => {
    const cat = row.categories as { id: string; slug: string; name: string; group_type: 'shoes' | 'bags' } | null;
    const rawImages = (row.product_images as Array<{ public_url: string; sort_order: number; is_primary: boolean }>) || [];
    const sortedImages = [...rawImages]
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
      .map((i) => i.public_url)
      .filter(Boolean);

    const rawColors = (row.product_colors as Array<{ id: string; name: string; hex: string; sort_order: number }>) || [];
    const colors: ProductColor[] = [...rawColors]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => ({ id: c.id, name: c.name, hex: c.hex }));

    const rawSizes = (row.product_sizes as Array<{ id: string; size_label: string; sort_order: number }>) || [];
    const sortedSizes = [...rawSizes].sort((a, b) => a.sort_order - b.sort_order);
    const sizeLabelById = new Map(sortedSizes.map((s) => [s.id, s.size_label]));

    const rawVariants = (row.product_variants as Array<{
      id: string;
      product_id: string;
      color_id: string;
      size_id: string | null;
      stock_quantity: number;
      reserved_quantity: number;
      is_active: boolean;
    }>) || [];

    const variants: ProductVariant[] = rawVariants
      .filter((v) => v.is_active)
      .map((v) => ({
        id: v.id,
        productId: v.product_id,
        colorId: v.color_id,
        sizeId: v.size_id,
        sizeLabel: v.size_id ? sizeLabelById.get(v.size_id) || null : null,
        stockQuantity: v.stock_quantity,
        reservedQuantity: v.reserved_quantity,
        availableQuantity: Math.max(0, v.stock_quantity - v.reserved_quantity),
      }));

    const sizeStock: Record<string, number> = {};
    if (sortedSizes.length > 0) {
      for (const s of sortedSizes) {
        sizeStock[s.size_label] = variants
          .filter((v) => v.sizeId === s.id)
          .reduce((acc, v) => acc + v.availableQuantity, 0);
      }
    }

    const totalStock = variants.reduce((sum, v) => sum + v.availableQuantity, 0);

    return {
      id: String(row.id),
      sku: String(row.sku),
      name: String(row.name),
      description: String(row.description || ''),
      price: Number(row.price),
      oldPrice: row.old_price ? Number(row.old_price) : undefined,
      images: sortedImages.length > 0 ? sortedImages : ['/src/assets/images/shoes_heels_gold_1795970662737.jpg'],
      categoryId: String(row.category_id),
      categorySlug: cat?.slug || '',
      categoryName: cat?.name || '',
      group: cat?.group_type || 'shoes',
      colors,
      sizes: sortedSizes.length > 0 ? sortedSizes.map((s) => s.size_label) : undefined,
      sizeStock: sortedSizes.length > 0 ? sizeStock : undefined,
      variants,
      stock: totalStock,
      isNew: Boolean(row.is_new),
      isBestSeller: Boolean(row.is_best_seller),
      material: row.material ? String(row.material) : undefined,
    };
  });
}

// ---------------------------------------------------------------------
// Profile, Staff & Favorites
// ---------------------------------------------------------------------

export async function fetchProfileFromDb(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, city, address')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    phone: data.phone || '',
    city: data.city || 'حلب',
    address: data.address || '',
  };
}

export async function updateProfileInDb(
  userId: string,
  updates: Partial<UserProfile>,
  fallbackEmail = ''
): Promise<void> {
  if (!supabase) return;
  const payload: Record<string, unknown> = {
    id: userId,
    ...(fallbackEmail ? { email: fallbackEmail } : {}),
    ...(updates.fullName !== undefined ? { full_name: updates.fullName } : {}),
    ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
    ...(updates.city !== undefined ? { city: updates.city } : {}),
    ...(updates.address !== undefined ? { address: updates.address } : {}),
  };
  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });

  if (error) throw new Error(error.message);
}

export async function fetchCurrentStaffRoleFromDb(userId: string): Promise<AdminRole | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from('staff_members')
    .select('role, is_active')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();

  return (data?.role as AdminRole | undefined) || null;
}

export async function fetchFavoritesFromDb(userId: string): Promise<string[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('favorites')
    .select('product_id')
    .eq('user_id', userId);

  if (error || !data) return [];
  return data.map((r) => r.product_id);
}

export async function toggleFavoriteInDb(userId: string, productId: string, currentlyFav: boolean): Promise<void> {
  if (!supabase) return;
  if (currentlyFav) {
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('favorites')
      .insert({ user_id: userId, product_id: productId });
    if (error) throw new Error(error.message);
  }
}

// ---------------------------------------------------------------------
// Store Settings (ShamCash)
// ---------------------------------------------------------------------

export async function fetchShamCashSettingsFromDb(): Promise<ShamCashSettings> {
  if (!supabase) return EMPTY_SHAMCASH_SETTINGS;
  const { data, error } = await supabase
    .from('store_settings')
    .select(
      'shamcash_account_holder, shamcash_account_number, shamcash_qr_public_url, shamcash_welcome_message, updated_at'
    )
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) return EMPTY_SHAMCASH_SETTINGS;
  return {
    accountHolderName: data.shamcash_account_holder || '',
    accountNumber: data.shamcash_account_number || '',
    qrCodeImage: data.shamcash_qr_public_url || '',
    welcomeMessage: data.shamcash_welcome_message || '',
    updatedAt: data.updated_at ? formatDbTimestamp(data.updated_at) : undefined,
  };
}

export async function updateShamCashSettingsInDb(
  settings: ShamCashSettings,
  userId: string
): Promise<ShamCashSettings> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  let qrStoragePath: string | null = null;
  let qrPublicUrl: string | null = settings.qrCodeImage || null;

  if (settings.qrCodeImage && settings.qrCodeImage.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('store-assets', 'shamcash-qr', settings.qrCodeImage);
    qrStoragePath = uploaded.storagePath;
    qrPublicUrl = uploaded.publicUrl;
  }

  const { data, error } = await supabase
    .from('store_settings')
    .update({
      shamcash_account_holder: settings.accountHolderName.trim(),
      shamcash_account_number: settings.accountNumber.trim(),
      shamcash_qr_storage_path: qrStoragePath,
      shamcash_qr_public_url: qrPublicUrl,
      shamcash_welcome_message: settings.welcomeMessage.trim(),
      updated_by: userId,
    })
    .eq('id', 1)
    .select(
      'shamcash_account_holder, shamcash_account_number, shamcash_qr_public_url, shamcash_welcome_message, updated_at'
    )
    .single();

  if (error || !data) throw new Error(error?.message || 'تعذر تحديث إعدادات شام كاش');
  return {
    accountHolderName: data.shamcash_account_holder || '',
    accountNumber: data.shamcash_account_number || '',
    qrCodeImage: data.shamcash_qr_public_url || '',
    welcomeMessage: data.shamcash_welcome_message || '',
    updatedAt: formatDbTimestamp(data.updated_at),
  };
}

// ---------------------------------------------------------------------
// Orders, Transfer Proofs & Reservations
// ---------------------------------------------------------------------

export async function fetchOrdersFromDb(): Promise<Order[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select(`
      id,
      order_number,
      customer_name,
      customer_phone,
      city,
      address,
      notes,
      total_amount,
      status,
      created_at,
      order_items (
        product_id,
        product_name_snapshot,
        color_name_snapshot,
        size_snapshot,
        quantity,
        unit_price_snapshot,
        image_url_snapshot
      )
    `)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row: Record<string, unknown>) => {
    const items = (row.order_items as Array<Record<string, unknown>>) || [];
    return {
      id: String(row.id),
      orderNumber: String(row.order_number),
      customerName: String(row.customer_name),
      customerPhone: String(row.customer_phone),
      city: String(row.city),
      address: String(row.address),
      notes: row.notes ? String(row.notes) : undefined,
      totalAmount: Number(row.total_amount),
      status: DB_TO_UI_ORDER_STATUS[String(row.status)] || 'pending',
      createdAt: formatDbTimestamp(String(row.created_at)),
      items: items.map((it) => ({
        productId: String(it.product_id || ''),
        productName: String(it.product_name_snapshot),
        colorName: String(it.color_name_snapshot),
        size: it.size_snapshot ? String(it.size_snapshot) : undefined,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unit_price_snapshot),
        image: String(it.image_url_snapshot || ''),
      })),
    };
  });
}

export async function createOrderInDb(payload: {
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes?: string;
  items: CartItem[];
  reservationId?: string;
}): Promise<Order> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  await ensureSupabaseSession();

  const rpcItems = payload.items.map((item) => {
    const variant = resolveVariantForSelection(item.product, item.selectedColor.id, item.selectedSize);
    if (!variant) {
      throw new Error(`تعذر تحديد نسخة المخزون للمنتج ${item.product.name}`);
    }
    return { variant_id: variant.id, quantity: item.quantity };
  });

  const { data, error } = await supabase.rpc('create_order_with_snapshot', {
    p_customer_name: payload.customerName,
    p_customer_phone: payload.customerPhone,
    p_city: payload.city,
    p_address: payload.address,
    p_notes: payload.notes || '',
    p_items: rpcItems,
    p_reservation_id: payload.reservationId || null,
  });

  if (error || !data) {
    throw new Error(error?.message || 'تعذر تسجيل الطلب');
  }

  return {
    id: data.id,
    orderNumber: data.order_number,
    customerName: data.customer_name,
    customerPhone: data.customer_phone,
    city: data.city,
    address: data.address,
    notes: data.notes || undefined,
    totalAmount: Number(data.total_amount),
    status: DB_TO_UI_ORDER_STATUS[data.status] || 'pending',
    createdAt: formatDbTimestamp(data.created_at),
    items: payload.items.map((i) => ({
      productId: i.product.id,
      productName: i.product.name,
      colorName: i.selectedColor.name,
      size: i.selectedSize,
      quantity: i.quantity,
      unitPrice: i.product.price,
      image: i.product.images[0],
    })),
  };
}

export async function fetchTransferProofsFromDb(): Promise<TransferProof[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('transfer_proofs')
    .select(`
      id,
      order_id,
      amount_syp,
      receipt_storage_path,
      sender_name,
      sender_phone,
      transaction_ref,
      submitted_at,
      status,
      reviewed_at,
      rejection_reason,
      orders ( order_number )
    `)
    .order('submitted_at', { ascending: false });

  if (error || !data) return [];

  const proofs = await Promise.all(
    data.map(async (row: Record<string, unknown>) => {
      let signedUrl: string | undefined;
      const path = row.receipt_storage_path ? String(row.receipt_storage_path) : '';
      if (path && supabase) {
        const { data: signed } = await supabase.storage
          .from('transfer-receipts')
          .createSignedUrl(path, 3600);
        signedUrl = signed?.signedUrl;
      }
      const orderRel = row.orders as { order_number?: string } | null;
      return {
        id: String(row.id),
        orderId: String(row.order_id),
        orderNumber: orderRel?.order_number || '',
        amountSyp: Number(row.amount_syp),
        receiptImage: signedUrl,
        senderName: row.sender_name ? String(row.sender_name) : undefined,
        senderPhone: row.sender_phone ? String(row.sender_phone) : undefined,
        transactionRef: row.transaction_ref ? String(row.transaction_ref) : undefined,
        submittedAt: formatDbTimestamp(String(row.submitted_at)),
        status: row.status as TransferProof['status'],
        reviewedAt: row.reviewed_at ? formatDbTimestamp(String(row.reviewed_at)) : undefined,
        rejectionReason: row.rejection_reason ? String(row.rejection_reason) : undefined,
      };
    })
  );

  return proofs;
}

export async function submitTransferProofInDb(payload: {
  orderId: string;
  receiptImage?: string;
  senderName?: string;
  senderPhone?: string;
  transactionRef?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const uid = await ensureSupabaseSession();

  let receiptStoragePath: string | null = null;
  if (payload.receiptImage && payload.receiptImage.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('transfer-receipts', uid, payload.receiptImage);
    receiptStoragePath = uploaded.storagePath;
  }

  const { error } = await supabase.rpc('submit_transfer_proof', {
    p_order_id: payload.orderId,
    p_receipt_storage_path: receiptStoragePath,
    p_sender_name: payload.senderName || null,
    p_sender_phone: payload.senderPhone || null,
    p_transaction_ref: payload.transactionRef || null,
  });

  if (error) throw new Error(error.message);
}

export async function reviewTransferProofInDb(
  proofId: string,
  decision: 'approve' | 'reject',
  rejectionReason?: string
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('review_transfer_proof', {
    p_proof_id: proofId,
    p_decision: decision,
    p_rejection_reason: rejectionReason || null,
  });
  if (error) throw new Error(error.message);
}

export async function updateOrderStatusInDb(orderId: string, status: OrderStatus): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('update_order_workflow_status', {
    p_order_id: orderId,
    p_new_status: UI_TO_DB_ORDER_STATUS[status],
  });
  if (error) throw new Error(error.message);
}

export async function fetchReservationsFromDb(): Promise<Reservation[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('reservations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    reservationNumber: String(row.reservation_number),
    productId: String(row.product_id || ''),
    productName: String(row.product_name_snapshot),
    productImage: String(row.product_image_snapshot || ''),
    unitPrice: Number(row.unit_price_snapshot),
    colorName: String(row.color_name_snapshot),
    size: row.size_snapshot ? String(row.size_snapshot) : undefined,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    pickupBranch: String(row.pickup_address || STORE_OFFICIAL_ADDRESS),
    durationHours: Number(row.duration_hours || 24),
    expiresAtUtc: String(row.expires_at),
    holdUntil: formatDbTimestamp(String(row.expires_at)),
    status: DB_TO_UI_RES_STATUS[String(row.status)] || 'active',
    createdAt: formatDbTimestamp(String(row.created_at)),
  }));
}

export async function createReservationInDb(payload: {
  product: Product;
  color: ProductColor;
  size?: string;
  customerName: string;
  customerPhone: string;
}): Promise<Reservation> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  await ensureSupabaseSession();

  const variant = resolveVariantForSelection(payload.product, payload.color.id, payload.size);
  if (!variant) {
    throw new Error('لا توجد نسخة متاحة من هذا اللون والمقاس');
  }

  const { data, error } = await supabase.rpc('create_free_reservation', {
    p_variant_id: variant.id,
    p_customer_name: payload.customerName,
    p_customer_phone: payload.customerPhone,
  });

  if (error || !data) {
    throw new Error(error?.message || 'تعذر تثبيت الحجز');
  }

  return {
    id: data.id,
    reservationNumber: data.reservation_number,
    productId: data.product_id || payload.product.id,
    productName: data.product_name_snapshot,
    productImage: data.product_image_snapshot,
    unitPrice: Number(data.unit_price_snapshot),
    colorName: data.color_name_snapshot,
    size: data.size_snapshot || undefined,
    customerName: data.customer_name,
    customerPhone: data.customer_phone,
    pickupBranch: data.pickup_address,
    durationHours: Number(data.duration_hours || 24),
    expiresAtUtc: data.expires_at,
    holdUntil: formatDbTimestamp(data.expires_at),
    status: DB_TO_UI_RES_STATUS[data.status] || 'active',
    createdAt: formatDbTimestamp(data.created_at),
  };
}

export async function cancelReservationInDb(reservationId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('cancel_reservation', {
    p_reservation_id: reservationId,
  });
  if (error) throw new Error(error.message);
}

export async function updateReservationStatusInDb(
  reservationId: string,
  status: ReservationStatus
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('update_reservation_workflow_status', {
    p_reservation_id: reservationId,
    p_new_status: UI_TO_DB_RES_STATUS[status],
  });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------
// Admin Catalog, Customers & Staff Operations
// ---------------------------------------------------------------------

export async function createProductInDb(product: Product): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  let imageUrl = product.images[0] || '';
  let storagePath = '';
  if (imageUrl.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('product-images', 'catalog', imageUrl);
    imageUrl = uploaded.publicUrl;
    storagePath = uploaded.storagePath;
  }

  const { error } = await supabase.rpc('admin_create_product_with_variants', {
    p_sku: product.sku,
    p_category_id: product.categoryId,
    p_name: product.name,
    p_description: product.description,
    p_price: product.price,
    p_image_url: imageUrl,
    p_image_storage_path: storagePath,
    p_color_name: product.colors[0]?.name || 'أسود ملكي',
    p_color_hex: product.colors[0]?.hex || '#141416',
    p_sizes: product.sizes && product.sizes.length > 0 ? product.sizes : null,
    p_total_stock: product.stock,
  });

  if (error) throw new Error(error.message);
}

export async function updateProductInDb(product: Product): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  let imageUrl = product.images[0] || '';
  let storagePath = '';
  if (imageUrl.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('product-images', 'catalog', imageUrl);
    imageUrl = uploaded.publicUrl;
    storagePath = uploaded.storagePath;
  }

  const { error } = await supabase.rpc('admin_update_product', {
    p_product_id: product.id,
    p_category_id: product.categoryId,
    p_name: product.name,
    p_description: product.description,
    p_price: product.price,
    p_old_price: product.oldPrice ?? null,
    p_material: product.material ?? null,
    p_image_url: imageUrl || null,
    p_image_storage_path: storagePath || null,
  });

  if (error) {
    // Fallback direct update under manager RLS if RPC wasn't applied yet
    const { error: fallbackErr } = await supabase
      .from('products')
      .update({
        category_id: product.categoryId,
        name: product.name,
        description: product.description,
        price: product.price,
        old_price: product.oldPrice ?? null,
        material: product.material || '',
      })
      .eq('id', product.id);
    if (fallbackErr) throw new Error(fallbackErr.message);
  }
}

export async function adjustProductStockInDb(productId: string, delta: number): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_adjust_product_stock', {
    p_product_id: productId,
    p_delta: delta,
  });
  if (error) throw new Error(error.message);
}

export async function deleteProductInDb(productId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) throw new Error(error.message);
}

export async function fetchStaffNotificationsFromDb(): Promise<AdminNotification[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, body, reference_type, reference_id, is_read, created_at')
    .not('target_staff_role', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    referenceType: row.reference_type ? String(row.reference_type) : undefined,
    referenceId: row.reference_id ? String(row.reference_id) : undefined,
    isRead: Boolean(row.is_read),
    createdAt: formatDbTimestamp(String(row.created_at)),
  }));
}

export async function markStaffNotificationReadInDb(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function fetchCustomersForAdmin(): Promise<CustomerSummary[]> {
  if (!supabase) return [];
  const { data: profilesData, error: profErr } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, city, created_at')
    .order('created_at', { ascending: false });

  if (profErr || !profilesData) return [];

  const { data: ordersData } = await supabase
    .from('orders')
    .select('user_id, total_amount, status');

  const agg = new Map<string, { count: number; total: number }>();
  for (const ord of ordersData || []) {
    if (ord.status === 'cancelled') continue;
    const prev = agg.get(ord.user_id) || { count: 0, total: 0 };
    agg.set(ord.user_id, {
      count: prev.count + 1,
      total: prev.total + Number(ord.total_amount || 0),
    });
  }

  return profilesData.map((p) => {
    const stats = agg.get(p.id) || { count: 0, total: 0 };
    return {
      id: p.id,
      fullName: p.full_name,
      email: p.email || '—',
      phone: p.phone || '—',
      city: p.city || 'حلب',
      ordersCount: stats.count,
      totalSpent: stats.total,
      joinedAt: String(p.created_at).slice(0, 10),
    };
  });
}

export async function fetchStaffForAdmin(): Promise<AdminStaffMember[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('staff_members')
    .select('id, full_name, email, phone, role, is_active, last_active_at, created_at')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((s) => ({
    id: s.id,
    fullName: s.full_name,
    email: s.email,
    phone: s.phone || '—',
    role: s.role as AdminRole,
    active: Boolean(s.is_active),
    lastActive: s.last_active_at ? formatDbTimestamp(s.last_active_at) : 'مسجل',
  }));
}

export async function addStaffInDb(payload: {
  fullName: string;
  email: string;
  phone: string;
  role: AdminRole;
  createdBy: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.from('staff_members').insert({
    full_name: payload.fullName.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim(),
    role: payload.role,
    is_active: true,
    created_by: payload.createdBy,
  });
  if (error) throw new Error(error.message);
}

export async function toggleStaffActiveInDb(id: string, nextActive: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase
    .from('staff_members')
    .update({ is_active: nextActive })
    .eq('id', id);
  if (error) throw new Error(error.message);
}
