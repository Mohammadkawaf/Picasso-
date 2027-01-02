export type CategoryGroup = 'shoes' | 'bags';

export interface Category {
  id: string;
  slug: string;
  name: string;
  group: CategoryGroup;
  groupLabel: string;
  description: string;
  sortOrder?: number;
  isActive?: boolean;
  productCount?: number;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
  imageUrl?: string;
}

export interface ProductImage {
  id: string;
  url: string;
  colorId?: string | null;
  isPrimary?: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  colorId: string;
  colorName?: string;
  colorHex?: string;
  sizeId?: string | null;
  sizeLabel?: string | null;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  price: number; // SYP
  oldPrice?: number; // SYP
  images: string[];
  imageRecords?: ProductImage[];
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  additionalCategoryIds?: string[];
  group: CategoryGroup;
  colors: ProductColor[];
  sizes?: string[]; // Numeric sizes e.g. ['36','37','38','39','40','41'] for shoes; omitted for bags unless explicitly needed
  sizeStock?: Record<string, number>; // Per-size stock counts to disable unavailable sizes
  variants?: ProductVariant[];
  stock: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  material?: string;
}

export interface CartItem {
  id: string;
  product: Product;
  selectedColor: ProductColor;
  selectedSize?: string;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'payment_review'
  | 'paid'
  | 'payment_rejected'
  | 'confirmed'
  | 'shipping'
  | 'delivered'
  | 'cancelled';

export interface ShamCashSettings {
  accountHolderName: string;
  accountNumber: string;
  qrCodeImage?: string;
  welcomeMessage: string;
  updatedAt?: string;
}

export type DeliveryMethod = 'pickup' | 'home_delivery';

export interface DeliveryGovernorateConfig {
  name: string;
  enabled: boolean;
  feeSyp: number;
  note?: string;
}

export interface DeliveryConfig {
  enabled: boolean;
  generalNote: string;
  governorates: DeliveryGovernorateConfig[];
}

export interface StoreSettings {
  storeName: string;
  officialPickupAddress: string;
  reservationDurationHours: number;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string;
  storeLatitude?: number | null;
  storeLongitude?: number | null;
  deliveryConfig?: DeliveryConfig;
  updatedAt?: string;
}

export type TransferProofStatus = 'pending_review' | 'approved' | 'rejected';

export interface TransferProof {
  id: string;
  orderId: string;
  orderNumber: string;
  amountSyp: number;
  receiptImage?: string;
  senderName?: string;
  senderPhone?: string;
  transactionRef?: string;
  submittedAt: string;
  status: TransferProofStatus;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface OrderItemSummary {
  productId: string;
  productName: string;
  colorName: string;
  size?: string;
  quantity: number;
  unitPrice: number;
  image: string;
}

export type OrderChannel = 'online' | 'in_store';

export interface Order {
  id: string;
  orderNumber: string;
  channel?: OrderChannel;
  deliveryMethod?: DeliveryMethod;
  deliveryFeeSyp?: number;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes?: string;
  items: OrderItemSummary[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  createdAtIso?: string;
}

export type ReservationStatus = 'active' | 'confirmed' | 'completed' | 'expired' | 'cancelled';

export interface StockAlert {
  id: string;
  productId: string;
  productName?: string;
  colorId?: string | null;
  colorName?: string;
  sizeLabel?: string;
  contactPhone: string;
  status: 'waiting' | 'notified' | 'cancelled';
  createdAt: string;
}

export type InventoryMovementType =
  | 'online_order_confirmed'
  | 'in_store_sale'
  | 'restock'
  | 'adjustment'
  | 'reservation_hold'
  | 'reservation_release'
  | 'initial_stock';

export interface InventoryMovement {
  id: string;
  productId?: string | null;
  variantId?: string | null;
  movementType: InventoryMovementType;
  quantityDelta: number;
  unitPriceSyp: number;
  productNameSnapshot: string;
  variantLabelSnapshot: string;
  note: string;
  createdAt: string;
}

export interface ProductMatrixInput {
  sku: string;
  categoryId: string;
  additionalCategoryIds?: string[];
  name: string;
  description: string;
  price: number;
  oldPrice?: number;
  material?: string;
  images: string[];
  imageColorIndices?: Array<number | null>;
  colors: Array<{ name: string; hex: string }>;
  sizes?: string[];
  isBestSeller?: boolean;
  matrix: Array<{ colorIndex: number; sizeLabel?: string; stockQuantity: number }>;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  referenceType?: string;
  referenceId?: string;
  isRead: boolean;
  createdAt: string;
}

export type AdminNotification = AppNotification;

export interface AdminAuditLog {
  id: string;
  actorRole?: AdminRole;
  action: string;
  entityType: string;
  entityId: string;
  oldData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  createdAt: string;
}

export interface Reservation {
  id: string;
  reservationNumber: string;
  productId: string;
  productName: string;
  productImage: string;
  unitPrice: number;
  colorName: string;
  size?: string;
  customerName: string;
  customerPhone: string;
  pickupBranch: string;
  durationHours?: number;
  expiresAtUtc?: string;
  holdUntil: string;
  status: ReservationStatus;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  preferredSize?: string;
  city?: string;
  address?: string;
}

export type AdminRole = 'manager' | 'supervisor';

export interface AdminStaffMember {
  id: string;
  userId?: string | null;
  fullName: string;
  email: string;
  phone: string;
  role: AdminRole;
  active: boolean;
  lastActive: string;
}

export interface CustomerSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  preferredSize?: string;
  ordersCount: number;
  totalSpent: number;
  joinedAt: string;
}


