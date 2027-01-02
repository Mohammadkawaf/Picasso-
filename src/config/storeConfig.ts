import {
  Category,
  DeliveryConfig,
  DeliveryGovernorateConfig,
  Order,
  Product,
  ShamCashSettings,
  StoreSettings,
} from '../types';
import { formatSYP } from '../utils/currency';

export const STORE_OFFICIAL_ADDRESS = 'حلب – سيف الدولة – جانب ملبوسات النملات';

export const RESERVATION_DURATION_HOURS = 24;

export const SYRIAN_GOVERNORATES: string[] = [
  'حلب',
  'دمشق',
  'ريف دمشق',
  'حمص',
  'حماة',
  'اللاذقية',
  'طرطوس',
  'إدلب',
  'درعا',
  'السويداء',
  'دير الزور',
  'الحسكة',
  'الرقة',
  'القنيطرة',
];

export const DEFAULT_DELIVERY_CONFIG: DeliveryConfig = {
  enabled: true,
  generalNote: 'لا يتم تجهيز طلب الشراء أو التوصيل إلا بعد تأكيد عملية الدفع عبر شام كاش.',
  governorates: SYRIAN_GOVERNORATES.map((name) =>
    name === 'حلب'
      ? { name, enabled: true, feeSyp: 0, note: 'توصيل مجاني داخل حلب' }
      : { name, enabled: false, feeSyp: 0, note: '' }
  ),
};

export function normalizeDeliveryConfig(raw: unknown): DeliveryConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      enabled: DEFAULT_DELIVERY_CONFIG.enabled,
      generalNote: DEFAULT_DELIVERY_CONFIG.generalNote,
      governorates: DEFAULT_DELIVERY_CONFIG.governorates.map((g) => ({ ...g })),
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawList = Array.isArray(obj.governorates) ? obj.governorates : [];
  const byName = new Map<string, DeliveryGovernorateConfig>();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const name = String(entry.name || '').trim();
    if (!name) continue;
    const parsedFee = Math.round(Number(entry.feeSyp ?? 0));
    byName.set(name, {
      name,
      enabled: Boolean(entry.enabled),
      feeSyp: Number.isFinite(parsedFee) && parsedFee > 0 ? parsedFee : 0,
      note: typeof entry.note === 'string' ? entry.note.trim() : '',
    });
  }

  const merged: DeliveryGovernorateConfig[] = SYRIAN_GOVERNORATES.map((name) => {
    const existing = byName.get(name);
    if (existing) return existing;
    return name === 'حلب'
      ? { name, enabled: true, feeSyp: 0, note: 'توصيل مجاني داخل حلب' }
      : { name, enabled: false, feeSyp: 0, note: '' };
  });

  // Keep any extra custom regions added by manager
  for (const [name, entry] of byName.entries()) {
    if (!SYRIAN_GOVERNORATES.includes(name)) {
      merged.push(entry);
    }
  }

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
    generalNote:
      typeof obj.generalNote === 'string'
        ? obj.generalNote
        : DEFAULT_DELIVERY_CONFIG.generalNote,
    governorates: merged,
  };
}

export function getGovernorateDeliveryConfig(
  config: DeliveryConfig | undefined,
  city: string
): DeliveryGovernorateConfig | undefined {
  const normalized = normalizeDeliveryConfig(config);
  const trimmed = city.trim();
  return normalized.governorates.find((g) => g.name.trim() === trimmed);
}

export function getDeliveryMethodLabel(order: Pick<Order, 'channel' | 'deliveryMethod'>): string {
  if (order.channel === 'in_store') return 'مبيع مباشر بالمحل';
  if (order.deliveryMethod === 'home_delivery') return 'توصيل للمنزل / شحن';
  return 'استلام من المتجر';
}

const OFFER_CATEGORY_PATTERN = /(offer|offers|sale|discount|عروض|العروض|خصم|خصومات|تخفيض|تخفيضات)/i;

/**
 * Determines whether a product belongs to Offers & Discounts:
 * either it has an active discount (oldPrice > price) or is assigned to an Offers category.
 */
export function isOfferProduct(product: Product, categories: Category[] = []): boolean {
  if (product.oldPrice && product.oldPrice > product.price) {
    return true;
  }
  if (
    OFFER_CATEGORY_PATTERN.test(product.categorySlug || '') ||
    OFFER_CATEGORY_PATTERN.test(product.categoryName || '')
  ) {
    return true;
  }
  if (product.additionalCategoryIds && product.additionalCategoryIds.length > 0 && categories.length > 0) {
    const extraSet = new Set(product.additionalCategoryIds);
    return categories.some(
      (cat) =>
        extraSet.has(cat.id) &&
        (OFFER_CATEGORY_PATTERN.test(cat.slug || '') || OFFER_CATEGORY_PATTERN.test(cat.name || ''))
    );
  }
  return false;
}

/**
 * Combines manually flagged best sellers (shown first) with automatic top-selling
 * products from confirmed online orders and in-store POS sales.
 */
export function getCombinedBestSellers(
  products: Product[],
  soldCounts: Record<string, number> = {}
): Product[] {
  const manual: Product[] = [];
  const auto: Product[] = [];

  for (const product of products) {
    if (product.isBestSeller) {
      manual.push(product);
    } else if ((soldCounts[product.id] ?? 0) > 0) {
      auto.push(product);
    }
  }

  manual.sort((a, b) => (soldCounts[b.id] ?? 0) - (soldCounts[a.id] ?? 0));
  auto.sort((a, b) => (soldCounts[b.id] ?? 0) - (soldCounts[a.id] ?? 0));

  return [...manual, ...auto];
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'PICASSO – بيكاسو',
  officialPickupAddress: STORE_OFFICIAL_ADDRESS,
  reservationDurationHours: RESERVATION_DURATION_HOURS,
  contactPhone: '+963 11 334 8900',
  contactEmail: 'concierge@picasso-sy.com',
  whatsappNumber: '',
  storeLatitude: null,
  storeLongitude: null,
  deliveryConfig: DEFAULT_DELIVERY_CONFIG,
};

export const EMPTY_SHAMCASH_SETTINGS: ShamCashSettings = {
  accountHolderName: '',
  accountNumber: '',
  qrCodeImage: '',
  welcomeMessage: '',
};

export function isShamCashConfigured(settings: ShamCashSettings): boolean {
  return Boolean(settings.accountHolderName.trim() && settings.accountNumber.trim());
}

/**
 * Transfer proof submission validation rule:
 * - Receipt image alone is sufficient
 * - Sender name + sender phone together are sufficient without image
 * - Receipt image + sender details together are valid
 * - Transaction reference is always optional
 */
export function canSubmitTransferProof(payload: {
  receiptImage?: string;
  senderName?: string;
  senderPhone?: string;
}): boolean {
  const hasReceipt = Boolean(payload.receiptImage && payload.receiptImage.trim());
  const hasSenderPair = Boolean(
    payload.senderName &&
      payload.senderName.trim() &&
      payload.senderPhone &&
      payload.senderPhone.trim()
  );
  return hasReceipt || hasSenderPair;
}

/**
 * Computes reservation expiration timestamps from a base timestamp.
 */
export function computeReservationExpiry(
  baseTimestampIso?: string,
  durationHours: number = RESERVATION_DURATION_HOURS
): { createdAt: string; holdUntil: string; expiresAtUtc: string; durationHours: number } {
  const baseDate = baseTimestampIso ? new Date(baseTimestampIso) : new Date();
  const expiresDate = new Date(baseDate.getTime() + durationHours * 60 * 60 * 1000);

  return {
    createdAt: baseDate.toISOString().slice(0, 16).replace('T', ' '),
    holdUntil: expiresDate.toISOString().slice(0, 16).replace('T', ' '),
    expiresAtUtc: expiresDate.toISOString(),
    durationHours,
  };
}

/**
 * Checks whether a product (and optionally a specific size) is currently available in stock.
 */
export function isProductSizeAvailable(product: Product, size?: string): boolean {
  if (product.stock <= 0) return false;
  if (size && product.sizeStock) {
    return (product.sizeStock[size] ?? 0) > 0;
  }
  return true;
}

/**
 * Checks whether a specific color + size variant is currently available in stock.
 */
export function isProductVariantAvailable(
  product: Product,
  colorId?: string,
  size?: string
): boolean {
  if (!isProductSizeAvailable(product, size)) return false;
  if (!product.variants || product.variants.length === 0 || !colorId) return true;

  if (size) {
    const exactSized = product.variants.filter(
      (v) => v.colorId === colorId && v.sizeLabel === size
    );
    if (exactSized.length > 0) {
      return exactSized.some((v) => v.availableQuantity > 0);
    }
    const productUsesSizes = product.variants.some((v) => Boolean(v.sizeLabel));
    if (productUsesSizes) {
      return false;
    }
  }

  const matching = product.variants.filter(
    (v) => v.colorId === colorId && !v.sizeLabel
  );
  if (matching.length === 0) {
    return product.variants.some((v) => v.colorId === colorId && v.availableQuantity > 0);
  }
  return matching.some((v) => v.availableQuantity > 0);
}

/**
 * Returns sorted sizes available specifically for a chosen color.
 */
export function getAvailableSizesForColor(product: Product, colorId?: string | null): string[] {
  const allSizes = product.sizes || [];
  if (allSizes.length === 0 && (!product.variants || product.variants.length === 0)) {
    return [];
  }

  if (product.variants && product.variants.length > 0 && colorId) {
    const sizedVariants = product.variants.filter(
      (v) => v.colorId === colorId && Boolean(v.sizeLabel) && v.availableQuantity > 0
    );
    const uniqueSizes = Array.from(new Set(sizedVariants.map((v) => v.sizeLabel as string)));
    return uniqueSizes.sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  }

  return allSizes.filter((s) => isProductSizeAvailable(product, s));
}

/**
 * Returns total available stock for a specific color (and optional size).
 */
export function getColorAvailableStock(
  product: Product,
  colorId?: string | null,
  size?: string
): number {
  if (!product.variants || product.variants.length === 0 || !colorId) {
    if (size && product.sizeStock) {
      return Math.max(0, product.sizeStock[size] ?? 0);
    }
    return product.stock;
  }

  const byColor = product.variants.filter((v) => v.colorId === colorId);
  if (size) {
    return byColor
      .filter((v) => v.sizeLabel === size)
      .reduce((sum, v) => sum + Math.max(0, v.availableQuantity), 0);
  }
  return byColor.reduce((sum, v) => sum + Math.max(0, v.availableQuantity), 0);
}

/**
 * Normalizes a Syrian phone number into international WhatsApp digits (e.g. 09xxxxxxxx -> 9639xxxxxxxx).
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('963')) return digits;
  if (digits.startsWith('09')) return `963${digits.slice(1)}`;
  if (digits.startsWith('9') && digits.length === 9) return `963${digits}`;
  return digits;
}

export function formatWhatsAppPaymentConfirmationText(
  order: Order,
  pickupAddress: string = STORE_OFFICIAL_ADDRESS
): string {
  const itemsText = order.items
    .map((item, idx) => {
      const details = [
        item.productName,
        `اللون: ${item.colorName}`,
        item.size ? `المقاس: ${item.size}` : null,
        `الكمية: ${item.quantity}`,
      ]
        .filter(Boolean)
        .join(' — ');
      return `${idx + 1}. ${details}`;
    })
    .join('\n');

  const isHomeDelivery = order.deliveryMethod === 'home_delivery';
  const fee = Math.max(0, Number(order.deliveryFeeSyp ?? 0));
  const deliveryLine = isHomeDelivery
    ? `• *طريقة الاستلام:* توصيل للمنزل / شحن (${order.city})`
    : `• *طريقة الاستلام:* استلام من المتجر`;
  const addressLine = isHomeDelivery
    ? `• *عنوان التوصيل:* ${order.city} — ${order.address}`
    : `• *عنوان الاستلام الرسمي:* ${pickupAddress}`;
  const feeLine = isHomeDelivery
    ? `• *أجرة التوصيل:* ${fee > 0 ? formatSYP(fee) : 'مجاني'}`
    : null;
  const closingLine = isHomeDelivery
    ? 'سيتم تجهيز طلبكِ وتنسيق التوصيل إلى عنوانكِ المذكور أعلاه 💛'
    : 'بانتظار تشريفكِ لاستلام طلبكِ في متجر PICASSO 💛';

  return [
    '✨ *PICASSO – بيكاسو للأحذية والحقائب النسائية* ✨',
    '────────────────────',
    `عزيزتي *${order.customerName}*، تم تأكيد استلام دفعتكِ بنجاح ✅`,
    '',
    `• *رقم الطلب المرجعي:* ${order.orderNumber}`,
    deliveryLine,
    '• *تفاصيل الطلب:*',
    itemsText,
    feeLine,
    `• *المبلغ المدفوع:* ${formatSYP(order.totalAmount)}`,
    addressLine,
    '',
    closingLine,
  ]
    .filter((line) => line !== null)
    .join('\n');
}

export function buildWhatsAppPaymentConfirmationUrl(
  order: Order,
  pickupAddress: string = STORE_OFFICIAL_ADDRESS
): string {
  const phone = normalizeWhatsAppPhone(order.customerPhone);
  const text = encodeURIComponent(formatWhatsAppPaymentConfirmationText(order, pickupAddress));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildStoreWhatsAppSupportUrl(whatsappNumber: string, message?: string): string {
  const phone = normalizeWhatsAppPhone(whatsappNumber);
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return phone ? `https://wa.me/${phone}${text}` : `https://wa.me/${text}`;
}

export function isEmailIdentifier(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Generates a deterministic auth email when a customer signs up with phone-only,
 * keeping full compatibility with Supabase Auth email+password sessions.
 */
export function buildSyntheticPhoneAuthEmail(phone: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  return normalized ? `u${normalized}@phone.picasso-sy.com` : '';
}

export function isSyntheticAuthEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.endsWith('@phone.picasso-sy.com') || email.endsWith('@phone.picasso-sy.local');
}


