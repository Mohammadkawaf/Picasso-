import { supabase } from '../lib/supabase';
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
  OrderChannel,
  OrderStatus,
  Product,
  ProductColor,
  ProductImage,
  ProductMatrixInput,
  ProductVariant,
  Reservation,
  ReservationStatus,
  ShamCashSettings,
  StockAlert,
  StoreSettings,
  TransferProof,
  UserProfile,
} from '../types';
import {
  DEFAULT_DELIVERY_CONFIG,
  DEFAULT_STORE_SETTINGS,
  EMPTY_SHAMCASH_SETTINGS,
  STORE_OFFICIAL_ADDRESS,
  buildSyntheticPhoneAuthEmail,
  isEmailIdentifier,
  normalizeDeliveryConfig,
} from '../config/storeConfig';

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
  const user = sessionData.session?.user;
  if (!user?.id || user.is_anonymous) {
    throw new Error('يرجى تسجيل الدخول للمتابعة');
  }
  return user.id;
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

export async function fetchCategoriesFromDb(includeInactive = false): Promise<Category[]> {
  if (!supabase) return [];
  let query = supabase
    .from('categories')
    .select('id, slug, name, group_type, group_label, description, sort_order, is_active')
    .order('sort_order', { ascending: true });

  if (!includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    group: row.group_type,
    groupLabel: row.group_label,
    description: row.description || '',
    sortOrder: Number(row.sort_order ?? 0),
    isActive: row.is_active !== false,
  }));
}

export async function saveCategoryInDb(payload: {
  id?: string;
  slug?: string;
  name: string;
  group: 'shoes' | 'bags';
  description: string;
  sortOrder: number;
  isActive: boolean;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const groupLabel = payload.group === 'shoes' ? 'أحذية نسائية' : 'حقائب نسائية';
  if (payload.id) {
    const { error } = await supabase
      .from('categories')
      .update({
        name: payload.name.trim(),
        group_type: payload.group,
        group_label: groupLabel,
        description: payload.description.trim(),
        sort_order: payload.sortOrder,
        is_active: payload.isActive,
      })
      .eq('id', payload.id);
    if (error) throw new Error(error.message);
  } else {
    const slug =
      payload.slug?.trim() ||
      `${payload.group}-${Date.now().toString(36)}`;
    const { error } = await supabase.from('categories').insert({
      slug,
      name: payload.name.trim(),
      group_type: payload.group,
      group_label: groupLabel,
      description: payload.description.trim(),
      sort_order: payload.sortOrder,
      is_active: payload.isActive,
    });
    if (error) throw new Error(error.message);
  }
}

export async function deleteCategoryInDb(categoryId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.from('categories').delete().eq('id', categoryId);
  if (error) {
    if (error.code === '23503') {
      throw new Error('لا يمكن حذف تصنيف يحتوي على منتجات حالية؛ يمكنك إخفاؤه أو نقل منتجاته أولاً.');
    }
    throw new Error(error.message);
  }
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
      metadata,
      categories ( id, slug, name, group_type ),
      product_images ( id, public_url, color_id, sort_order, is_primary ),
      product_colors ( id, name, hex, sort_order ),
      product_sizes ( id, size_label, sort_order ),
      product_variants ( id, product_id, color_id, size_id, stock_quantity, reserved_quantity, is_active )
    `)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error || !data) return [];

  return data.map((row: Record<string, unknown>) => {
    const cat = row.categories as { id: string; slug: string; name: string; group_type: 'shoes' | 'bags' } | null;
    const rawImages = (row.product_images as Array<{
      id: string;
      public_url: string;
      color_id?: string | null;
      sort_order: number;
      is_primary: boolean;
    }>) || [];
    const sortedImageRows = [...rawImages]
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
      .filter((i) => Boolean(i.public_url));

    const imageRecords: ProductImage[] = sortedImageRows.map((i) => ({
      id: i.id,
      url: i.public_url,
      colorId: i.color_id || null,
      isPrimary: Boolean(i.is_primary),
    }));
    const sortedImages = imageRecords.map((i) => i.url);

    const rawColors = (row.product_colors as Array<{ id: string; name: string; hex: string; sort_order: number }>) || [];
    const colors: ProductColor[] = [...rawColors]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => {
        const linkedImg = imageRecords.find((img) => img.colorId === c.id);
        return {
          id: c.id,
          name: c.name,
          hex: c.hex,
          imageUrl: linkedImg?.url,
        };
      });
    const colorById = new Map(colors.map((c) => [c.id, c]));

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
      .map((v) => {
        const col = colorById.get(v.color_id);
        return {
          id: v.id,
          productId: v.product_id,
          colorId: v.color_id,
          colorName: col?.name,
          colorHex: col?.hex,
          sizeId: v.size_id,
          sizeLabel: v.size_id ? sizeLabelById.get(v.size_id) || null : null,
          stockQuantity: v.stock_quantity,
          reservedQuantity: v.reserved_quantity,
          availableQuantity: Math.max(0, v.stock_quantity - v.reserved_quantity),
        };
      });

    const sizeStock: Record<string, number> = {};
    if (sortedSizes.length > 0) {
      for (const s of sortedSizes) {
        sizeStock[s.size_label] = variants
          .filter((v) => v.sizeId === s.id)
          .reduce((acc, v) => acc + v.availableQuantity, 0);
      }
    }

    const totalStock = variants.reduce((sum, v) => sum + v.availableQuantity, 0);

    const rawMeta = (row.metadata as Record<string, unknown> | null) || null;
    const rawExtraCats = Array.isArray(rawMeta?.additional_category_ids)
      ? (rawMeta.additional_category_ids as unknown[])
      : [];
    const primaryCatId = String(row.category_id);
    const additionalCategoryIds = Array.from(
      new Set(
        rawExtraCats
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim())
          .filter((id) => id !== primaryCatId)
      )
    );

    return {
      id: String(row.id),
      sku: String(row.sku),
      name: String(row.name),
      description: String(row.description || ''),
      price: Number(row.price),
      oldPrice: row.old_price ? Number(row.old_price) : undefined,
      images: sortedImages.length > 0 ? sortedImages : ['/src/assets/images/shoes_heels_gold_1795970662737.jpg'],
      imageRecords,
      categoryId: primaryCatId,
      categorySlug: cat?.slug || '',
      categoryName: cat?.name || '',
      additionalCategoryIds: additionalCategoryIds.length > 0 ? additionalCategoryIds : undefined,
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

export async function fetchBestSellerSalesFromDb(limit = 24): Promise<Record<string, number>> {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc('get_best_seller_product_ids', {
    p_limit: limit,
  });

  if (error || !Array.isArray(data)) {
    return {};
  }

  const map: Record<string, number> = {};
  for (const row of data as Array<{ product_id?: string; sold_quantity?: number | string }>) {
    if (row?.product_id) {
      const qty = Math.max(0, Math.round(Number(row.sold_quantity ?? 0)));
      if (qty > 0) {
        map[String(row.product_id)] = qty;
      }
    }
  }
  return map;
}

// ---------------------------------------------------------------------
// Profile, Staff & Favorites
// ---------------------------------------------------------------------

export async function fetchProfileFromDb(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, preferred_size, city, address')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    phone: data.phone || '',
    preferredSize: data.preferred_size || '',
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
    ...(updates.preferredSize !== undefined ? { preferred_size: updates.preferredSize } : {}),
    ...(updates.city !== undefined ? { city: updates.city } : {}),
    ...(updates.address !== undefined ? { address: updates.address } : {}),
  };
  const { error } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' });

  if (error) throw new Error(error.message);
}

export async function resolveLoginEmailInDb(identifier: string): Promise<string> {
  const trimmed = identifier.trim();
  if (isEmailIdentifier(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (!supabase) {
    return buildSyntheticPhoneAuthEmail(trimmed);
  }
  try {
    const { data, error } = await supabase.rpc('resolve_login_email', {
      p_identifier: trimmed,
    });
    if (!error && typeof data === 'string' && data.trim()) {
      return data.trim().toLowerCase();
    }
  } catch {
    // Fallback to deterministic phone auth email format
  }
  return buildSyntheticPhoneAuthEmail(trimmed);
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

function mapStoreSettingsRow(data: Record<string, unknown>): StoreSettings {
  const latRaw = data.store_latitude;
  const lngRaw = data.store_longitude;
  return {
    storeName: String(data.store_name || DEFAULT_STORE_SETTINGS.storeName),
    officialPickupAddress: String(
      data.official_pickup_address || DEFAULT_STORE_SETTINGS.officialPickupAddress
    ),
    reservationDurationHours: Number(
      data.reservation_duration_hours || DEFAULT_STORE_SETTINGS.reservationDurationHours
    ),
    contactPhone: String(data.contact_phone || DEFAULT_STORE_SETTINGS.contactPhone),
    contactEmail: String(data.contact_email || DEFAULT_STORE_SETTINGS.contactEmail),
    whatsappNumber: String(data.whatsapp_number || ''),
    storeLatitude:
      typeof latRaw === 'number' && Number.isFinite(latRaw) ? latRaw : null,
    storeLongitude:
      typeof lngRaw === 'number' && Number.isFinite(lngRaw) ? lngRaw : null,
    deliveryConfig:
      data.delivery_config !== undefined
        ? normalizeDeliveryConfig(data.delivery_config)
        : DEFAULT_DELIVERY_CONFIG,
    updatedAt: data.updated_at ? formatDbTimestamp(String(data.updated_at)) : undefined,
  };
}

export async function fetchStoreSettingsFromDb(): Promise<StoreSettings> {
  if (!supabase) return DEFAULT_STORE_SETTINGS;
  const fullWithDeliverySelect =
    'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, store_latitude, store_longitude, delivery_config, updated_at';
  const fullSelect =
    'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, store_latitude, store_longitude, updated_at';
  const baseSelect =
    'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, updated_at';

  const withDelivery = await supabase
    .from('store_settings')
    .select(fullWithDeliverySelect)
    .eq('id', 1)
    .maybeSingle();

  if (!withDelivery.error && withDelivery.data) {
    return mapStoreSettingsRow(withDelivery.data as Record<string, unknown>);
  }

  const { data, error } = await supabase
    .from('store_settings')
    .select(fullSelect)
    .eq('id', 1)
    .maybeSingle();

  if (!error && data) {
    return mapStoreSettingsRow(data as Record<string, unknown>);
  }

  // Fallback if SQL migration for store_latitude / store_longitude / delivery_config has not been applied yet
  const fallback = await supabase
    .from('store_settings')
    .select(baseSelect)
    .eq('id', 1)
    .maybeSingle();

  if (fallback.error || !fallback.data) return DEFAULT_STORE_SETTINGS;
  return mapStoreSettingsRow(fallback.data as Record<string, unknown>);
}

export async function updateStoreSettingsInDb(
  settings: StoreSettings,
  userId: string
): Promise<StoreSettings> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const fullWithDeliverySelect =
    'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, store_latitude, store_longitude, delivery_config, updated_at';
  const fullSelect =
    'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, store_latitude, store_longitude, updated_at';

  const basePayload = {
    store_name: settings.storeName.trim() || DEFAULT_STORE_SETTINGS.storeName,
    official_pickup_address:
      settings.officialPickupAddress.trim() || DEFAULT_STORE_SETTINGS.officialPickupAddress,
    contact_phone: settings.contactPhone.trim(),
    contact_email: settings.contactEmail.trim(),
    whatsapp_number: settings.whatsappNumber.trim(),
    updated_by: userId,
  };

  const hasCoords =
    typeof settings.storeLatitude === 'number' &&
    Number.isFinite(settings.storeLatitude) &&
    typeof settings.storeLongitude === 'number' &&
    Number.isFinite(settings.storeLongitude);

  const attempt = await supabase
    .from('store_settings')
    .update({
      ...basePayload,
      store_latitude: hasCoords ? settings.storeLatitude : null,
      store_longitude: hasCoords ? settings.storeLongitude : null,
    })
    .eq('id', 1)
    .select(fullWithDeliverySelect)
    .single();

  if (!attempt.error && attempt.data) {
    return mapStoreSettingsRow(attempt.data as Record<string, unknown>);
  }

  // Retry without delivery_config in select if migration hasn't been run yet
  const attemptNoDelivery = await supabase
    .from('store_settings')
    .update({
      ...basePayload,
      store_latitude: hasCoords ? settings.storeLatitude : null,
      store_longitude: hasCoords ? settings.storeLongitude : null,
    })
    .eq('id', 1)
    .select(fullSelect)
    .single();

  if (!attemptNoDelivery.error && attemptNoDelivery.data) {
    return mapStoreSettingsRow(attemptNoDelivery.data as Record<string, unknown>);
  }

  const errMsg = attemptNoDelivery.error?.message || attempt.error?.message || '';
  if (errMsg.includes('store_latitude') || errMsg.includes('store_longitude')) {
    if (!hasCoords) {
      const retry = await supabase
        .from('store_settings')
        .update(basePayload)
        .eq('id', 1)
        .select(
          'store_name, official_pickup_address, reservation_duration_hours, contact_phone, contact_email, whatsapp_number, updated_at'
        )
        .single();
      if (!retry.error && retry.data) {
        return mapStoreSettingsRow(retry.data as Record<string, unknown>);
      }
    }
    throw new Error(
      'يرجى تشغيل تحديث قاعدة البيانات (إضافة عمودي store_latitude و store_longitude لجدول store_settings) في Supabase أولاً.'
    );
  }

  throw new Error(errMsg || 'تعذر حفظ إعدادات المتجر');
}

export async function updateDeliveryConfigInDb(
  config: DeliveryConfig,
  userId: string
): Promise<DeliveryConfig> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const normalized = normalizeDeliveryConfig(config);

  const { data, error } = await supabase
    .from('store_settings')
    .update({
      delivery_config: normalized,
      updated_by: userId,
    })
    .eq('id', 1)
    .select('delivery_config')
    .single();

  if (error || !data) {
    const msg = error?.message || '';
    if (msg.includes('delivery_config')) {
      throw new Error(
        'يرجى تشغيل ملف التحديث 20261230_home_delivery.sql في Supabase SQL Editor أولاً لتفعيل إعدادات التوصيل.'
      );
    }
    throw new Error(msg || 'تعذر حفظ إعدادات التوصيل');
  }

  return normalizeDeliveryConfig((data as Record<string, unknown>).delivery_config);
}

// ---------------------------------------------------------------------
// Orders, Transfer Proofs & Reservations
// ---------------------------------------------------------------------

function mapOrderRow(row: Record<string, unknown>): Order {
  const items = (row.order_items as Array<Record<string, unknown>>) || [];
  const rawMethod = String(row.delivery_method || 'pickup');
  const deliveryMethod: DeliveryMethod =
    rawMethod === 'home_delivery' ? 'home_delivery' : 'pickup';
  const rawFee = Number(row.delivery_fee_syp ?? 0);
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    channel: (row.channel as OrderChannel) || 'online',
    deliveryMethod,
    deliveryFeeSyp: Number.isFinite(rawFee) && rawFee > 0 ? Math.round(rawFee) : 0,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    city: String(row.city),
    address: String(row.address),
    notes: row.notes ? String(row.notes) : undefined,
    totalAmount: Number(row.total_amount),
    status: DB_TO_UI_ORDER_STATUS[String(row.status)] || 'pending',
    createdAt: formatDbTimestamp(String(row.created_at)),
    createdAtIso: row.created_at ? String(row.created_at) : undefined,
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
}

export async function fetchOrdersFromDb(): Promise<Order[]> {
  if (!supabase) return [];
  const fullSelect = `
      id,
      order_number,
      channel,
      delivery_method,
      delivery_fee_syp,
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
    `;
  const baseSelect = `
      id,
      order_number,
      channel,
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
    `;

  const { data, error } = await supabase
    .from('orders')
    .select(fullSelect)
    .order('created_at', { ascending: false });

  if (!error && data) {
    return data.map((row) => mapOrderRow(row as Record<string, unknown>));
  }

  // Fallback if SQL migration for delivery_method / delivery_fee_syp has not been applied yet
  const fallback = await supabase
    .from('orders')
    .select(baseSelect)
    .order('created_at', { ascending: false });

  if (fallback.error || !fallback.data) return [];
  return fallback.data.map((row) => mapOrderRow(row as Record<string, unknown>));
}

export async function createOrderInDb(payload: {
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes?: string;
  items: CartItem[];
  reservationId?: string;
  deliveryMethod?: DeliveryMethod;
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

  const requestedMethod: DeliveryMethod =
    payload.reservationId ? 'pickup' : payload.deliveryMethod === 'home_delivery' ? 'home_delivery' : 'pickup';

  let { data, error } = await supabase.rpc('create_order_with_snapshot', {
    p_customer_name: payload.customerName,
    p_customer_phone: payload.customerPhone,
    p_city: payload.city,
    p_address: payload.address,
    p_notes: payload.notes || '',
    p_items: rpcItems,
    p_reservation_id: payload.reservationId || null,
    p_delivery_method: requestedMethod,
  });

  // Fallback ONLY for store pickup orders if SQL migration 20261230_home_delivery.sql hasn't run yet
  if (
    error &&
    requestedMethod === 'pickup' &&
    (error.message?.includes('p_delivery_method') || error.message?.includes('schema cache'))
  ) {
    const retry = await supabase.rpc('create_order_with_snapshot', {
      p_customer_name: payload.customerName,
      p_customer_phone: payload.customerPhone,
      p_city: payload.city,
      p_address: payload.address,
      p_notes: payload.notes || '',
      p_items: rpcItems,
      p_reservation_id: payload.reservationId || null,
    });
    data = retry.data;
    error = retry.error;
  } else if (
    error &&
    requestedMethod === 'home_delivery' &&
    (error.message?.includes('p_delivery_method') || error.message?.includes('schema cache'))
  ) {
    throw new Error(
      'خدمة التوصيل للمنزل تتطلب تشغيل ملف التحديث 20261230_home_delivery.sql في Supabase أولاً.'
    );
  }

  if (error || !data) {
    throw new Error(error?.message || 'تعذر تسجيل الطلب');
  }

  const row = data as Record<string, unknown>;
  const rawMethod = String(row.delivery_method || requestedMethod);
  const rawFee = Number(row.delivery_fee_syp ?? 0);

  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    deliveryMethod: rawMethod === 'home_delivery' ? 'home_delivery' : 'pickup',
    deliveryFeeSyp: Number.isFinite(rawFee) && rawFee > 0 ? Math.round(rawFee) : 0,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    city: String(row.city),
    address: String(row.address),
    notes: row.notes ? String(row.notes) : undefined,
    totalAmount: Number(row.total_amount),
    status: DB_TO_UI_ORDER_STATUS[String(row.status)] || 'pending',
    createdAt: formatDbTimestamp(String(row.created_at)),
    createdAtIso: row.created_at ? String(row.created_at) : undefined,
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

  const { data, error } = await supabase.rpc('admin_create_product_with_variants', {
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

  // Upload and attach any additional gallery images selected during product creation
  const productId = (data as { id?: string } | null)?.id;
  if (productId && product.images.length > 1) {
    for (const extraImg of product.images.slice(1)) {
      if (extraImg) {
        await addProductImageInDb({
          productId,
          imageUrl: extraImg,
          isPrimary: false,
        });
      }
    }
  }
  if (productId && product.additionalCategoryIds && product.additionalCategoryIds.length > 0) {
    await updateProductAdditionalCategoriesInDb(
      productId,
      product.categoryId,
      product.additionalCategoryIds
    );
  }
}

export async function updateProductAdditionalCategoriesInDb(
  productId: string,
  primaryCategoryId: string,
  additionalCategoryIds?: string[]
): Promise<void> {
  if (!supabase) return;
  const cleaned = Array.from(
    new Set(
      (additionalCategoryIds || [])
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter((id) => id.length > 0 && id !== primaryCategoryId)
    )
  );

  const { data: existingRow } = await supabase
    .from('products')
    .select('metadata')
    .eq('id', productId)
    .maybeSingle();

  const currentMeta =
    existingRow && existingRow.metadata && typeof existingRow.metadata === 'object'
      ? (existingRow.metadata as Record<string, unknown>)
      : {};

  const nextMeta: Record<string, unknown> = {
    ...currentMeta,
    additional_category_ids: cleaned,
  };

  const { error } = await supabase
    .from('products')
    .update({ metadata: nextMeta })
    .eq('id', productId);

  if (error) {
    throw new Error(error.message);
  }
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

  // Persist additional linked categories inside existing metadata jsonb column
  await updateProductAdditionalCategoriesInDb(
    product.id,
    product.categoryId,
    product.additionalCategoryIds
  );

  // Persist manual best-seller toggle under products_staff_write RLS
  await updateProductBestSellerInDb(product.id, Boolean(product.isBestSeller));
}

export async function updateProductBestSellerInDb(
  productId: string,
  isBestSeller: boolean
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('products')
    .update({ is_best_seller: isBestSeller })
    .eq('id', productId);

  if (error) {
    throw new Error(error.message);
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

export async function updateVariantStockInDb(
  variantId: string,
  stockQuantity: number
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_upsert_variant_stock', {
    p_variant_id: variantId,
    p_stock_quantity: stockQuantity,
  });
  if (error) throw new Error(error.message);
}

export async function saveProductVariantsInDb(
  productId: string,
  entries: Array<{ colorId: string; sizeLabel?: string; stockQuantity: number }>
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const normalizedEntries = entries.map((entry) => ({
    colorId: entry.colorId,
    sizeLabel: (entry.sizeLabel || '').trim(),
    stockQuantity: Math.max(0, Math.floor(entry.stockQuantity)),
  }));

  const { error } = await supabase.rpc('admin_save_product_variants', {
    p_product_id: productId,
    p_entries: normalizedEntries.map((entry) => ({
      color_id: entry.colorId,
      size_label: entry.sizeLabel,
      stock_quantity: entry.stockQuantity,
    })),
  });

  if (!error) return;

  const isMissingRpc =
    error.code === 'PGRST202' ||
    /could not find the function|schema cache|does not exist/i.test(error.message || '');

  if (!isMissingRpc) {
    throw new Error(error.message);
  }

  // Fallback direct table sync when schema.sql hasn't been re-run yet in Supabase SQL Editor
  const { data: productRow, error: prodErr } = await supabase
    .from('products')
    .select('sku')
    .eq('id', productId)
    .maybeSingle();
  if (prodErr) throw new Error(prodErr.message);

  const uniqueSizes = Array.from(
    new Set(normalizedEntries.map((e) => e.sizeLabel).filter(Boolean))
  );

  if (uniqueSizes.length > 0) {
    const sizeRows = uniqueSizes.map((sizeLabel, idx) => ({
      product_id: productId,
      size_label: sizeLabel,
      sort_order: /^\d+$/.test(sizeLabel) ? Number(sizeLabel) : 100 + idx,
    }));
    const { error: sizeUpsertErr } = await supabase
      .from('product_sizes')
      .upsert(sizeRows, { onConflict: 'product_id,size_label', ignoreDuplicates: true });
    if (sizeUpsertErr) {
      throw new Error(
        /row-level security|permission/i.test(sizeUpsertErr.message)
          ? 'يرجى تشغيل التحديث الأخير من ملف supabase/schema.sql في محرر SQL لتفعيل الصلاحية.'
          : sizeUpsertErr.message
      );
    }
  }

  const [{ data: dbSizes, error: dbSizesErr }, { data: dbVariants, error: dbVariantsErr }] =
    await Promise.all([
      supabase.from('product_sizes').select('id, size_label').eq('product_id', productId),
      supabase
        .from('product_variants')
        .select('id, color_id, size_id, reserved_quantity')
        .eq('product_id', productId),
    ]);

  if (dbSizesErr) throw new Error(dbSizesErr.message);
  if (dbVariantsErr) throw new Error(dbVariantsErr.message);

  const sizeIdByLabel = new Map<string, string>(
    (dbSizes || []).map((row) => [String(row.size_label), String(row.id)])
  );

  const existingVariants = dbVariants || [];
  const baseSku = productRow?.sku ? String(productRow.sku) : `PIC-${productId.slice(0, 4)}`;

  for (const entry of normalizedEntries) {
    const sizeId = entry.sizeLabel ? sizeIdByLabel.get(entry.sizeLabel) ?? null : null;
    const existing = existingVariants.find(
      (v) =>
        String(v.color_id) === entry.colorId &&
        (sizeId ? String(v.size_id || '') === sizeId : v.size_id === null)
    );

    if (existing) {
      const safeQty = Math.max(Number(existing.reserved_quantity || 0), entry.stockQuantity);
      const { error: updErr } = await supabase
        .from('product_variants')
        .update({ stock_quantity: safeQty, is_active: true })
        .eq('id', existing.id);
      if (updErr) throw new Error(updErr.message);
    } else {
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const skuVariant = `${baseSku}-${entry.colorId.slice(0, 4)}-${entry.sizeLabel || 'STD'}-${suffix}`;
      const { error: insErr } = await supabase.from('product_variants').insert({
        product_id: productId,
        color_id: entry.colorId,
        size_id: sizeId,
        sku_variant: skuVariant,
        stock_quantity: entry.stockQuantity,
        is_active: true,
      });
      if (insErr) throw new Error(insErr.message);
    }
  }
}

export async function addProductColorInDb(payload: {
  productId: string;
  colorName: string;
  colorHex: string;
  imageUrl?: string;
  initialStock?: number;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  let finalImageUrl = payload.imageUrl || '';
  let storagePath = '';
  if (finalImageUrl.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('product-images', 'catalog', finalImageUrl);
    finalImageUrl = uploaded.publicUrl;
    storagePath = uploaded.storagePath;
  }

  const { error } = await supabase.rpc('admin_add_product_color', {
    p_product_id: payload.productId,
    p_color_name: payload.colorName.trim(),
    p_color_hex: payload.colorHex.trim(),
    p_image_url: finalImageUrl || null,
    p_image_storage_path: storagePath,
    p_initial_stock: payload.initialStock ?? 0,
  });
  if (error) throw new Error(error.message);
}

export async function addProductImageInDb(payload: {
  productId: string;
  imageUrl: string;
  colorId?: string | null;
  isPrimary?: boolean;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  let finalUrl = payload.imageUrl;
  let storagePath = '';
  if (finalUrl.startsWith('data:')) {
    const uploaded = await uploadDataUrlToBucket('product-images', 'catalog', finalUrl);
    finalUrl = uploaded.publicUrl;
    storagePath = uploaded.storagePath;
  }

  const { error } = await supabase.rpc('admin_add_product_image', {
    p_product_id: payload.productId,
    p_image_url: finalUrl,
    p_storage_path: storagePath,
    p_color_id: payload.colorId || null,
    p_is_primary: Boolean(payload.isPrimary),
  });
  if (error) throw new Error(error.message);
}

export async function deleteProductImageInDb(imageId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_product_image', {
    p_image_id: imageId,
  });
  if (error) throw new Error(error.message);
}

export async function updateProductImageMetaInDb(payload: {
  imageId: string;
  productId: string;
  colorId: string | null;
  isPrimary?: boolean;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_product_image_meta', {
    p_image_id: payload.imageId,
    p_color_id: payload.colorId,
    p_is_primary: payload.isPrimary ?? null,
  });
  if (!error) return;

  const isMissingRpc =
    error.code === 'PGRST202' ||
    /could not find the function|schema cache|does not exist/i.test(error.message || '');
  if (!isMissingRpc) {
    throw new Error(error.message);
  }

  if (payload.isPrimary) {
    const { error: resetErr } = await supabase
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', payload.productId)
      .neq('id', payload.imageId);
    if (resetErr) throw new Error(resetErr.message);
  }

  const updateBody: { color_id: string | null; is_primary?: boolean } = {
    color_id: payload.colorId,
  };
  if (payload.isPrimary !== undefined) {
    updateBody.is_primary = payload.isPrimary;
  }

  const { error: updErr } = await supabase
    .from('product_images')
    .update(updateBody)
    .eq('id', payload.imageId);
  if (updErr) throw new Error(updErr.message);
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
    .limit(80);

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

export async function fetchCustomerNotificationsFromDb(userId: string): Promise<AppNotification[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, body, reference_type, reference_id, is_read, created_at')
    .eq('recipient_user_id', userId)
    .is('target_staff_role', null)
    .order('created_at', { ascending: false })
    .limit(80);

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

export async function markAllNotificationsReadInDb(
  scope: 'staff' | 'customer',
  userId?: string
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('mark_all_notifications_read', { p_scope: scope });
  if (error) {
    if (scope === 'staff') {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .not('target_staff_role', 'is', null)
        .eq('is_read', false);
    } else if (userId) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('recipient_user_id', userId)
        .is('target_staff_role', null)
        .eq('is_read', false);
    }
  }
}

export async function deleteNotificationInDb(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('notifications').delete().eq('id', id);
}

export async function clearReadNotificationsInDb(
  scope: 'staff' | 'customer',
  userId?: string
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('clear_read_notifications', { p_scope: scope });
  if (error) {
    if (scope === 'staff') {
      await supabase
        .from('notifications')
        .delete()
        .not('target_staff_role', 'is', null)
        .eq('is_read', true);
    } else if (userId) {
      await supabase
        .from('notifications')
        .delete()
        .eq('recipient_user_id', userId)
        .is('target_staff_role', null)
        .eq('is_read', true);
    }
  }
}

export async function fetchAuditLogsFromDb(): Promise<AdminAuditLog[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('id, actor_role, action, entity_type, entity_id, old_data, new_data, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    actorRole: (row.actor_role as AdminRole | undefined) || undefined,
    action: String(row.action),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    oldData: (row.old_data as Record<string, unknown> | null) || null,
    newData: (row.new_data as Record<string, unknown> | null) || null,
    createdAt: formatDbTimestamp(String(row.created_at)),
  }));
}

export async function fetchCustomersForAdmin(): Promise<CustomerSummary[]> {
  if (!supabase) return [];
  const { data: profilesData, error: profErr } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, city, address, preferred_size, created_at')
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
      address: p.address || '',
      preferredSize: p.preferred_size || '',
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
    .select('id, user_id, full_name, email, phone, role, is_active, last_active_at, created_at')
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map((s) => ({
    id: s.id,
    userId: s.user_id || null,
    fullName: s.full_name,
    email: s.email,
    phone: s.phone || '—',
    role: s.role as AdminRole,
    active: Boolean(s.is_active),
    lastActive: s.last_active_at
      ? formatDbTimestamp(s.last_active_at)
      : s.user_id
        ? 'مرتبط ومفعل'
        : 'بانتظار تسجيل الحساب',
  }));
}

export async function assignStaffByEmailInDb(payload: {
  email: string;
  role: AdminRole;
  fullName?: string;
  phone?: string;
}): Promise<AdminStaffMember> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { data, error } = await supabase.rpc('admin_assign_staff_by_email', {
    p_email: payload.email.trim().toLowerCase(),
    p_role: payload.role,
    p_full_name: payload.fullName?.trim() || null,
    p_phone: payload.phone?.trim() || null,
  });
  if (error || !data) throw new Error(error?.message || 'تعذر تعيين المشرف');
  return {
    id: data.id,
    userId: data.user_id || null,
    fullName: data.full_name,
    email: data.email,
    phone: data.phone || '—',
    role: data.role as AdminRole,
    active: Boolean(data.is_active),
    lastActive: data.user_id ? 'مرتبط ومفعل' : 'بانتظار تسجيل الحساب',
  };
}

export async function updateStaffRoleInDb(staffId: string, role: AdminRole): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_staff_role', {
    p_staff_id: staffId,
    p_role: role,
  });
  if (error) throw new Error(error.message);
}

export async function addStaffInDb(payload: {
  fullName: string;
  email: string;
  phone: string;
  role: AdminRole;
  createdBy: string;
}): Promise<void> {
  await assignStaffByEmailInDb({
    email: payload.email,
    role: payload.role,
    fullName: payload.fullName,
    phone: payload.phone,
  });
}

export async function toggleStaffActiveInDb(id: string, nextActive: boolean): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase
    .from('staff_members')
    .update({ is_active: nextActive })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------
// 30s Matrix Product Builder, Stock Alerts, In-Store POS & Ledger
// ---------------------------------------------------------------------

export async function createProductMatrixInDb(input: ProductMatrixInput): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');

  const uploadedImages: Array<{
    public_url: string;
    storage_path: string;
    is_primary: boolean;
    color_index: number | null;
  }> = [];
  for (let i = 0; i < input.images.length; i += 1) {
    const raw = input.images[i];
    if (!raw) continue;
    const rawColorIdx = input.imageColorIndices?.[i];
    const colorIndex =
      typeof rawColorIdx === 'number' && Number.isInteger(rawColorIdx) && rawColorIdx >= 0
        ? rawColorIdx
        : null;
    if (raw.startsWith('data:')) {
      const uploaded = await uploadDataUrlToBucket('product-images', 'catalog', raw);
      uploadedImages.push({
        public_url: uploaded.publicUrl,
        storage_path: uploaded.storagePath,
        is_primary: i === 0,
        color_index: colorIndex,
      });
    } else {
      uploadedImages.push({
        public_url: raw,
        storage_path: '',
        is_primary: i === 0,
        color_index: colorIndex,
      });
    }
  }

  const { data, error } = await supabase.rpc('admin_create_product_matrix', {
    p_sku: input.sku,
    p_category_id: input.categoryId,
    p_name: input.name,
    p_description: input.description,
    p_price: input.price,
    p_old_price: input.oldPrice ?? null,
    p_material: input.material ?? '',
    p_images: uploadedImages,
    p_colors: input.colors,
    p_sizes: input.sizes && input.sizes.length > 0 ? input.sizes : null,
    p_matrix: input.matrix.map((m) => ({
      color_index: m.colorIndex,
      size_label: m.sizeLabel || null,
      stock_quantity: m.stockQuantity,
    })),
  });

  if (error) throw new Error(error.message);

  const createdId = (data as { id?: string } | null)?.id;
  if (createdId && input.additionalCategoryIds && input.additionalCategoryIds.length > 0) {
    await updateProductAdditionalCategoriesInDb(
      createdId,
      input.categoryId,
      input.additionalCategoryIds
    );
  }
  if (createdId && input.isBestSeller) {
    await updateProductBestSellerInDb(createdId, true);
  }
}

export async function submitStockAlertInDb(payload: {
  productId: string;
  colorId?: string | null;
  sizeLabel?: string;
  contactPhone: string;
}): Promise<StockAlert> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  await ensureSupabaseSession();

  const { data, error } = await supabase.rpc('submit_stock_alert', {
    p_product_id: payload.productId,
    p_color_id: payload.colorId || null,
    p_size_label: payload.sizeLabel || '',
    p_contact_phone: payload.contactPhone.trim(),
  });

  if (error || !data) throw new Error(error?.message || 'تعذر تسجيل طلب التنبيه');
  return {
    id: String(data.id),
    productId: String(data.product_id),
    colorId: data.color_id ? String(data.color_id) : null,
    sizeLabel: data.size_label ? String(data.size_label) : undefined,
    contactPhone: String(data.contact_phone),
    status: data.status as StockAlert['status'],
    createdAt: formatDbTimestamp(String(data.created_at)),
  };
}

export async function fetchStockAlertsForAdmin(): Promise<StockAlert[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('stock_alerts')
    .select(`
      id,
      product_id,
      color_id,
      size_label,
      contact_phone,
      status,
      created_at,
      products ( name ),
      product_colors ( name )
    `)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data.map((row: Record<string, unknown>) => {
    const prod = row.products as { name?: string } | null;
    const col = row.product_colors as { name?: string } | null;
    return {
      id: String(row.id),
      productId: String(row.product_id),
      productName: prod?.name || 'منتج',
      colorId: row.color_id ? String(row.color_id) : null,
      colorName: col?.name || undefined,
      sizeLabel: row.size_label ? String(row.size_label) : undefined,
      contactPhone: String(row.contact_phone),
      status: row.status as StockAlert['status'],
      createdAt: formatDbTimestamp(String(row.created_at)),
    };
  });
}

export async function updateStockAlertStatusInDb(
  alertId: string,
  status: StockAlert['status']
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('update_stock_alert_status', {
    p_alert_id: alertId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function recordInStoreSaleInDb(payload: {
  variantId: string;
  quantity: number;
  unitPrice?: number;
  defaultUnitPrice?: number;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}): Promise<Order> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const hasCustomPrice =
    typeof payload.unitPrice === 'number' &&
    payload.unitPrice > 0 &&
    payload.unitPrice !== payload.defaultUnitPrice;

  const { data, error } = await supabase.rpc('record_in_store_sale', {
    p_variant_id: payload.variantId,
    p_quantity: payload.quantity,
    p_customer_name: payload.customerName?.trim() || 'زبونة المحل',
    p_customer_phone: payload.customerPhone?.trim() || '—',
    p_notes: payload.notes?.trim() || '',
    p_unit_price:
      typeof payload.unitPrice === 'number' && payload.unitPrice > 0
        ? Math.round(payload.unitPrice)
        : null,
  });

  if (error) {
    const isMissingRpc =
      error.code === 'PGRST202' ||
      /could not find the function|schema cache|does not exist/i.test(error.message || '');
    if (isMissingRpc) {
      if (hasCustomPrice) {
        throw new Error(
          'لتثبيت سعر مخفض/مخصص في البيع المباشر، يرجى تشغيل تحديث SQL الجديد في محرر Supabase أولاً.'
        );
      }
      const fallback = await supabase.rpc('record_in_store_sale', {
        p_variant_id: payload.variantId,
        p_quantity: payload.quantity,
        p_customer_name: payload.customerName?.trim() || 'زبونة المحل',
        p_customer_phone: payload.customerPhone?.trim() || '—',
        p_notes: payload.notes?.trim() || '',
      });
      if (fallback.error || !fallback.data) {
        throw new Error(fallback.error?.message || 'تعذر تثبيت البيع المباشر');
      }
      const row = fallback.data;
      return {
        id: String(row.id),
        orderNumber: String(row.order_number),
        channel: 'in_store',
        customerName: String(row.customer_name),
        customerPhone: String(row.customer_phone),
        city: String(row.city),
        address: String(row.address),
        notes: row.notes ? String(row.notes) : undefined,
        totalAmount: Number(row.total_amount),
        status: 'delivered',
        createdAt: formatDbTimestamp(String(row.created_at)),
        createdAtIso: row.created_at ? String(row.created_at) : undefined,
        items: [],
      };
    }
    throw new Error(error.message || 'تعذر تثبيت البيع المباشر');
  }

  if (!data) throw new Error('تعذر تثبيت البيع المباشر');

  return {
    id: String(data.id),
    orderNumber: String(data.order_number),
    channel: 'in_store',
    customerName: String(data.customer_name),
    customerPhone: String(data.customer_phone),
    city: String(data.city),
    address: String(data.address),
    notes: data.notes ? String(data.notes) : undefined,
    totalAmount: Number(data.total_amount),
    status: 'delivered',
    createdAt: formatDbTimestamp(String(data.created_at)),
    createdAtIso: data.created_at ? String(data.created_at) : undefined,
    items: [],
  };
}

export async function fetchInventoryMovementsFromDb(): Promise<InventoryMovement[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('inventory_movements')
    .select(
      'id, product_id, variant_id, movement_type, quantity_delta, unit_price_syp, product_name_snapshot, variant_label_snapshot, note, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(120);

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    productId: row.product_id ? String(row.product_id) : null,
    variantId: row.variant_id ? String(row.variant_id) : null,
    movementType: row.movement_type as InventoryMovementType,
    quantityDelta: Number(row.quantity_delta),
    unitPriceSyp: Number(row.unit_price_syp || 0),
    productNameSnapshot: String(row.product_name_snapshot || ''),
    variantLabelSnapshot: String(row.variant_label_snapshot || ''),
    note: String(row.note || ''),
    createdAt: formatDbTimestamp(String(row.created_at)),
  }));
}

// ---------------------------------------------------------------------
// Manager-Only Full Edit & Delete Operations Across All Admin Sections
// ---------------------------------------------------------------------

function formatManagerRpcError(err: { code?: string; message?: string } | null, fallbackMsg: string): string {
  if (!err) return fallbackMsg;
  if (
    err.code === 'PGRST202' ||
    /could not find the function|schema cache|does not exist/i.test(err.message || '')
  ) {
    return 'يرجى تشغيل تحديث SQL الخاص بصلاحيات المدير الشاملة في محرر قاعدة البيانات Supabase أولاً.';
  }
  if (/Manager permission required/i.test(err.message || '')) {
    return 'هذا الإجراء متاح لحساب المدير العام فقط.';
  }
  return err.message || fallbackMsg;
}

export async function adminUpdateOrderDetailsInDb(payload: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes: string;
  totalAmount: number;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_order_details', {
    p_order_id: payload.orderId,
    p_customer_name: payload.customerName.trim(),
    p_customer_phone: payload.customerPhone.trim(),
    p_city: payload.city.trim(),
    p_address: payload.address.trim(),
    p_notes: payload.notes.trim(),
    p_total_amount: Math.max(1, Math.round(payload.totalAmount)),
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل بيانات الطلب'));
}

export async function adminDeleteOrderInDb(
  orderId: string,
  restoreStock = false
): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_order', {
    p_order_id: orderId,
    p_restore_stock: restoreStock,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف الطلب'));
}

export async function adminUpdateTransferProofInDb(payload: {
  proofId: string;
  amountSyp: number;
  senderName?: string;
  senderPhone?: string;
  transactionRef?: string;
  rejectionReason?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_transfer_proof', {
    p_proof_id: payload.proofId,
    p_amount_syp: Math.max(1, Math.round(payload.amountSyp)),
    p_sender_name: payload.senderName?.trim() || null,
    p_sender_phone: payload.senderPhone?.trim() || null,
    p_transaction_ref: payload.transactionRef?.trim() || null,
    p_rejection_reason: payload.rejectionReason?.trim() || null,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل بيانات إثبات التحويل'));
}

export async function adminDeleteTransferProofInDb(proofId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_transfer_proof', {
    p_proof_id: proofId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف إثبات التحويل'));
}

export async function adminUpdateReservationDetailsInDb(payload: {
  reservationId: string;
  customerName: string;
  customerPhone: string;
  pickupBranch: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_reservation_details', {
    p_reservation_id: payload.reservationId,
    p_customer_name: payload.customerName.trim(),
    p_customer_phone: payload.customerPhone.trim(),
    p_pickup_address: payload.pickupBranch.trim(),
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل بيانات الحجز'));
}

export async function adminDeleteReservationInDb(reservationId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_reservation', {
    p_reservation_id: reservationId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف الحجز'));
}

export async function adminUpdateProductColorInDb(payload: {
  colorId: string;
  name: string;
  hex: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_product_color', {
    p_color_id: payload.colorId,
    p_name: payload.name.trim(),
    p_hex: payload.hex.trim(),
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل اللون'));
}

export async function adminDeleteProductColorInDb(colorId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_product_color', {
    p_color_id: colorId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف اللون'));
}

export async function adminDeleteProductVariantInDb(variantId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_product_variant', {
    p_variant_id: variantId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف المقاس من المخزون'));
}

export async function adminUpdateInventoryMovementInDb(payload: {
  movementId: string;
  movementType: InventoryMovementType;
  quantityDelta: number;
  unitPriceSyp: number;
  note: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_inventory_movement', {
    p_movement_id: payload.movementId,
    p_movement_type: payload.movementType,
    p_quantity_delta: Math.round(payload.quantityDelta),
    p_unit_price_syp: Math.max(0, Math.round(payload.unitPriceSyp)),
    p_note: payload.note.trim(),
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل سجل حركة المخزون'));
}

export async function adminDeleteInventoryMovementInDb(movementId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_inventory_movement', {
    p_movement_id: movementId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف سجل حركة المخزون'));
}

export async function adminUpdateCustomerProfileInDb(payload: {
  userId: string;
  fullName: string;
  phone: string;
  city: string;
  address?: string;
  preferredSize?: string;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_customer_profile', {
    p_user_id: payload.userId,
    p_full_name: payload.fullName.trim(),
    p_phone: payload.phone.trim(),
    p_city: payload.city.trim(),
    p_address: payload.address?.trim() || '',
    p_preferred_size: payload.preferredSize?.trim() || '',
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل بيانات العميلة'));
}

export async function adminDeleteCustomerProfileInDb(userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_customer_profile', {
    p_user_id: userId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف ملف العميلة'));
}

export async function adminUpdateStaffMemberInDb(payload: {
  staffId: string;
  fullName: string;
  phone: string;
  role: AdminRole;
  active: boolean;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_staff_member', {
    p_staff_id: payload.staffId,
    p_full_name: payload.fullName.trim(),
    p_phone: payload.phone.trim(),
    p_role: payload.role,
    p_is_active: payload.active,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل بيانات العضو الإداري'));
}

export async function adminDeleteStaffMemberInDb(staffId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_staff_member', {
    p_staff_id: staffId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف العضو الإداري'));
}

export async function adminClearAllStaffNotificationsInDb(): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_clear_all_staff_notifications');
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف جميع الإشعارات'));
}

export async function adminDeleteAuditLogInDb(logId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_audit_log', {
    p_log_id: logId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف سجل الرقابة'));
}

export async function adminClearAuditLogsInDb(): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_clear_audit_logs');
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر مسح سجل الرقابة'));
}

export async function adminUpdateStockAlertInDb(payload: {
  alertId: string;
  contactPhone: string;
  sizeLabel: string;
  status: StockAlert['status'];
}): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_update_stock_alert', {
    p_alert_id: payload.alertId,
    p_contact_phone: payload.contactPhone.trim(),
    p_size_label: payload.sizeLabel.trim(),
    p_status: payload.status,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر تعديل طلب التنبيه'));
}

export async function adminDeleteStockAlertInDb(alertId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase غير مهيأ');
  const { error } = await supabase.rpc('admin_delete_stock_alert', {
    p_alert_id: alertId,
  });
  if (error) throw new Error(formatManagerRpcError(error, 'تعذر حذف طلب التنبيه'));
}

