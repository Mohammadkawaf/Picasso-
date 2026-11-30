import { Product, ShamCashSettings } from '../types';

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
