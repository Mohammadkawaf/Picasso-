import { Order, Product, ShamCashSettings } from '../types';
import { formatSYP } from '../utils/currency';

export const STORE_OFFICIAL_ADDRESS = 'حلب – سيف الدولة – جانب ملبوسات النملات';

export const RESERVATION_DURATION_HOURS = 24;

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
 * In Phase 2 (Supabase), `baseTimestampIso` will come directly from the database server time (`created_at`).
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

  const matching = product.variants.filter(
    (v) => v.colorId === colorId && (size ? v.sizeLabel === size : !v.sizeId)
  );
  if (matching.length === 0) {
    return product.variants.some((v) => v.colorId === colorId && v.availableQuantity > 0);
  }
  return matching.some((v) => v.availableQuantity > 0);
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

export function formatWhatsAppPaymentConfirmationText(order: Order): string {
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

  return [
    '✨ *PICASSO – بيكاسو للأحذية والحقائب النسائية* ✨',
    '────────────────────',
    `عزيزتي *${order.customerName}*، تم تأكيد استلام دفعتكِ بنجاح ✅`,
    '',
    `• *رقم الطلب المرجعي:* ${order.orderNumber}`,
    '• *تفاصيل الطلب:*',
    itemsText,
    `• *المبلغ المدفوع:* ${formatSYP(order.totalAmount)}`,
    `• *عنوان الاستلام الرسمي:* ${STORE_OFFICIAL_ADDRESS}`,
    '',
    'بانتظار تشريفكِ لاستلام طلبكِ في متجر PICASSO 💛',
  ].join('\n');
}

export function buildWhatsAppPaymentConfirmationUrl(order: Order): string {
  const phone = normalizeWhatsAppPhone(order.customerPhone);
  const text = encodeURIComponent(formatWhatsAppPaymentConfirmationText(order));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
