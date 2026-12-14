import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Search,
  Store,
  CheckCircle2,
  Printer,
  Plus,
  Minus,
  RotateCcw,
  Tag,
  Pencil,
  Trash2,
  X,
  Save,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole, Order, Product } from '../../types';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { OrderReceiptModal } from '../../components/common/OrderReceiptModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';

export const AdminPosPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const isManager = role === 'manager';

  const {
    products,
    orders,
    storeSettings,
    recordInStoreSale,
    updateOrderDetails,
    deleteOrder,
    showToast,
  } = useStore();

  const [query, setQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [unitPriceDraft, setUnitPriceDraft] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Manager-only Edit / Delete states for recent in-store orders
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editTotalAmount, setEditTotalAmount] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q)
        )
      : products;
    return list.slice(0, 12);
  }, [products, query]);

  const inStoreOrders = useMemo(
    () => orders.filter((o) => o.channel === 'in_store').slice(0, 15),
    [orders]
  );

  const activeProduct = selectedProduct
    ? products.find((p) => p.id === selectedProduct.id) || selectedProduct
    : null;

  const variants = activeProduct?.variants || [];
  const chosenVariant = variants.find((v) => v.id === selectedVariantId) || null;

  const parsedCustomUnitPrice = Number(unitPriceDraft);
  const hasExplicitDraft = unitPriceDraft.trim() !== '';
  const effectiveUnitPrice =
    activeProduct && hasExplicitDraft && Number.isFinite(parsedCustomUnitPrice) && parsedCustomUnitPrice > 0
      ? Math.round(parsedCustomUnitPrice)
      : !hasExplicitDraft
      ? activeProduct?.price || 0
      : 0;

  const priceDifference =
    activeProduct && effectiveUnitPrice > 0 ? activeProduct.price - effectiveUnitPrice : 0;

  const handleUnitPriceChange = (raw: string) => {
    const normalized = raw
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[^0-9]/g, '');
    setUnitPriceDraft(normalized);
  };

  const handleSelectProduct = (prod: Product) => {
    setSelectedProduct(prod);
    const firstAvailable = prod.variants?.find((v) => v.availableQuantity > 0);
    setSelectedVariantId(firstAvailable?.id || prod.variants?.[0]?.id || '');
    setQuantity(1);
    setUnitPriceDraft(String(prod.price));
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct || !chosenVariant) {
      showToast('يرجى اختيار المنتج واللون والمقاس أولاً', 'error');
      return;
    }
    if (chosenVariant.availableQuantity < quantity) {
      showToast('الكمية المطلوبة غير متوفرة حالياً في المخزون', 'error');
      return;
    }
    if (!effectiveUnitPrice || effectiveUnitPrice <= 0) {
      showToast('يرجى إدخال سعر بيع صحيح أكبر من صفر', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await recordInStoreSale({
        variantId: chosenVariant.id,
        quantity,
        unitPrice: effectiveUnitPrice,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      if (created) {
        setReceiptOrder(created);
        setQuantity(1);
        setUnitPriceDraft(String(activeProduct.price));
        setCustomerName('');
        setCustomerPhone('');
        setNotes('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (ord: Order) => {
    if (!isManager) return;
    setEditingOrder(ord);
    setEditCustomerName(ord.customerName);
    setEditCustomerPhone(ord.customerPhone);
    setEditNotes(ord.notes || '');
    setEditTotalAmount(String(ord.totalAmount));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !isManager) return;
    const total = Math.round(Number(editTotalAmount));
    if (!Number.isFinite(total) || total <= 0) {
      showToast('يرجى إدخال مبلغ صحيح أكبر من صفر', 'error');
      return;
    }
    setSavingEdit(true);
    try {
      const ok = await updateOrderDetails({
        orderId: editingOrder.id,
        customerName: editCustomerName.trim() || editingOrder.customerName,
        customerPhone: editCustomerPhone.trim() || '—',
        city: editingOrder.city,
        address: editingOrder.address,
        notes: editNotes.trim(),
        totalAmount: total,
      });
      if (ok) {
        setEditingOrder(null);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (restoreStock: boolean) => {
    if (!deletingOrder || !isManager) return;
    setDeletingBusy(true);
    try {
      await deleteOrder(deletingOrder.id, restoreStock);
      setDeletingOrder(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5] flex items-center gap-2">
            <Store className="w-6 h-6 text-[#D4AF37]" />
            <span>البيع السريع بالمحل (POS)</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            تسجيل المبيعات المباشرة في فرع ({storeSettings.officialPickupAddress}) مع إمكانية تعديل سعر البيع عند الخصم وخصم المخزون تلقائياً.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product & SKU Quick Picker */}
        <section className="lg:col-span-7 bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحثي باسم الحذاء/الحقيبة أو رمز SKU..."
              className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-0.5">
            {filteredProducts.map((p) => {
              const isSelected = activeProduct?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProduct(p)}
                  className={`text-right p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                    isSelected
                      ? 'bg-[#D4AF37]/12 border-[#D4AF37]'
                      : 'bg-[#19191F]/70 border-white/[0.06] hover:border-white/25'
                  }`}
                >
                  <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#121216] shrink-0">
                    <SafeImage
                      src={p.images[0]}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#FAF8F5] truncate">{p.name}</p>
                    <p className="text-[11px] text-[#7C776E] tabular-nums" dir="ltr">
                      {p.sku}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                        {formatSYP(p.price)}
                      </span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          p.stock > 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        متوفر: {p.stock}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Quick Sale Checkout Panel */}
        <section className="lg:col-span-5 bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-5">
          <h2 className="text-base font-bold text-[#D4AF37] border-b border-white/[0.06] pb-3">
            إتمام عملية بيع مباشر
          </h2>

          {!activeProduct ? (
            <p className="text-xs text-[#B5B0A6] py-8 text-center">
              اختاري قطعة من القائمة لاختيار اللون والمقاس وتسجيل عملية البيع.
            </p>
          ) : (
            <form onSubmit={handleSubmitSale} className="space-y-4">
              <div className="flex items-center justify-between gap-3 bg-[#19191F] rounded-xl p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#FAF8F5] truncate">{activeProduct.name}</p>
                  <p className="text-xs text-[#B5B0A6] tabular-nums mt-0.5">
                    السعر الأصلي: <span className="text-[#D4AF37] font-bold">{formatSYP(activeProduct.price)}</span>
                  </p>
                </div>
                <span className="text-[11px] text-[#7C776E] tabular-nums shrink-0" dir="ltr">
                  {activeProduct.sku}
                </span>
              </div>

              {/* Variants Grid */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5B0A6]">
                  اختاري اللون والمقاس *
                </label>
                {variants.length === 0 ? (
                  <p className="text-xs text-red-300">
                    لا توجد تركيبات مخزنية مسجلة لهذا المنتج — أضيفيها من إدارة المخزون.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {variants.map((v) => {
                      const active = selectedVariantId === v.id;
                      const available = v.availableQuantity > 0;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          disabled={!available}
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`p-2.5 rounded-xl border text-right text-xs transition-colors ${
                            !available
                              ? 'bg-[#0E0E12] border-white/[0.04] text-[#7C776E] opacity-45 cursor-not-allowed'
                              : active
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C] font-bold'
                              : 'bg-[#19191F] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span
                                className="w-3 h-3 rounded-full border border-black/25 shrink-0"
                                style={{ backgroundColor: v.colorHex || '#141416' }}
                              />
                              <span className="truncate">{v.colorName}</span>
                            </span>
                            {v.sizeLabel && (
                              <span className="tabular-nums font-bold">{v.sizeLabel}</span>
                            )}
                          </div>
                          <span
                            className={`block text-[10px] mt-0.5 tabular-nums ${
                              active ? 'text-[#0A0A0C]/80' : 'text-[#9C978E]'
                            }`}
                          >
                            متاح: {v.availableQuantity}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Editable Unit Sale Price for In-Store Discounts */}
              <div className="p-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/25 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pos-unit-price"
                    className="text-xs font-semibold text-[#FAF8F5] inline-flex items-center gap-1.5"
                  >
                    <Tag className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>سعر بيع القطعة الفعلي (ل.س)</span>
                  </label>
                  {effectiveUnitPrice !== activeProduct.price && (
                    <button
                      type="button"
                      onClick={() => setUnitPriceDraft(String(activeProduct.price))}
                      className="text-[11px] text-[#D4AF37] hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>استعادة السعر الأصلي</span>
                    </button>
                  )}
                </div>

                <input
                  id="pos-unit-price"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={unitPriceDraft}
                  onChange={(e) => handleUnitPriceChange(e.target.value)}
                  placeholder={String(activeProduct.price)}
                  className="w-full h-10 px-3 rounded-lg bg-[#121216] border border-white/15 text-sm font-bold text-[#D4AF37] text-right tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />

                {priceDifference > 0 ? (
                  <p className="text-[11px] text-emerald-400 tabular-nums">
                    خصم مباشر على القطعة: {formatSYP(priceDifference)} (لا يغيّر سعر الكتالوج العام)
                  </p>
                ) : priceDifference < 0 ? (
                  <p className="text-[11px] text-amber-300 tabular-nums">
                    سعر مخصص (+{formatSYP(Math.abs(priceDifference))} عن السعر الافتراضي)
                  </p>
                ) : (
                  <p className="text-[11px] text-[#7C776E]">
                    يمكنكِ تعديل السعر هنا عند منح خصم للزبونة داخل المحل.
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#B5B0A6]">الكمية المباعة</span>
                <div className="inline-flex items-center gap-2 bg-[#19191F] border border-white/10 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="إنقاص الكمية"
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/[0.06]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[28px] text-center text-sm font-bold text-[#D4AF37] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) =>
                        Math.min(chosenVariant?.availableQuantity || 1, q + 1)
                      )
                    }
                    aria-label="زيادة الكمية"
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/[0.06]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="اسم الزبونة (اختياري)"
                  className="h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="رقم الهاتف (اختياري)"
                  className="h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظة الفاتورة (اختياري)"
                className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
                <span className="text-xs text-[#B5B0A6]">الإجمالي المستحق</span>
                <div className="text-left">
                  {priceDifference > 0 && (
                    <span className="block text-[11px] text-[#7C776E] line-through tabular-nums">
                      {formatSYP(activeProduct.price * quantity)}
                    </span>
                  )}
                  <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
                    {formatSYP(effectiveUnitPrice * quantity)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !chosenVariant ||
                  chosenVariant.availableQuantity < quantity ||
                  effectiveUnitPrice <= 0
                }
                className="w-full min-h-[46px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E5C76B] disabled:opacity-50 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'جاري تسجيل البيع...' : 'تأكيد البيع وخصم المخزون'}</span>
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Recent In-Store Sales */}
      <section className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#FAF8F5]">
            آخر مبيعات المحل المباشرة ({inStoreOrders.length})
          </h2>
        </div>

        {inStoreOrders.length === 0 ? (
          <p className="text-xs text-[#7C776E] p-6 text-center">
            لم يتم تسجيل مبيعات مباشرة عبر نقطة البيع بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#16161B] border-b border-white/[0.08] text-[#B5B0A6]">
                <tr>
                  <th className="py-3 px-4 font-semibold">رقم الفاتورة</th>
                  <th className="py-3 px-4 font-semibold">الزبونة</th>
                  <th className="py-3 px-4 font-semibold">التفاصيل</th>
                  <th className="py-3 px-4 font-semibold">المبلغ</th>
                  <th className="py-3 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {inStoreOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 px-4 font-bold text-[#FAF8F5] tabular-nums" dir="ltr">
                      {ord.orderNumber}
                    </td>
                    <td className="py-3 px-4 text-[#FAF8F5]">
                      {ord.customerName}
                      {ord.customerPhone ? ` · ${ord.customerPhone}` : ''}
                    </td>
                    <td className="py-3 px-4 text-[#B5B0A6]">
                      {ord.items
                        .map(
                          (i) =>
                            `${i.productName} (${i.colorName}${i.size ? ` - ${i.size}` : ''}) ×${i.quantity}`
                        )
                        .join('، ')}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#D4AF37] tabular-nums">
                      {formatSYP(ord.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReceiptOrder(ord)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-[#FAF8F5] inline-flex items-center gap-1.5 hover:border-[#D4AF37]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>طباعة</span>
                        </button>

                        {isManager && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(ord)}
                              aria-label={`تعديل فاتورة ${ord.orderNumber}`}
                              className="min-h-[34px] min-w-[34px] px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-[#D4AF37] inline-flex items-center gap-1 hover:border-[#D4AF37]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingOrder(ord)}
                              aria-label={`حذف فاتورة ${ord.orderNumber}`}
                              className="min-h-[34px] min-w-[34px] px-2.5 rounded-lg bg-[#19191F] border border-red-500/25 text-red-400 inline-flex items-center gap-1 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <OrderReceiptModal
        order={receiptOrder}
        storeName={storeSettings.storeName}
        pickupAddress={storeSettings.officialPickupAddress}
        onClose={() => setReceiptOrder(null)}
      />

      {/* Manager-Only Edit POS Sale Modal */}
      {isManager && editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تعديل فاتورة ${editingOrder.orderNumber}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#FAF8F5]">
                تعديل فاتورة البيع المباشر — <span dir="ltr">{editingOrder.orderNumber}</span>
              </h2>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="إغلاق نافذة التعديل"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#B5B0A6] mb-1">اسم الزبونة</label>
                <input
                  type="text"
                  required
                  value={editCustomerName}
                  onChange={(e) => setEditCustomerName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">رقم الهاتف</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editCustomerPhone}
                  onChange={(e) => setEditCustomerPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">المبلغ الإجمالي النهائي (ل.س)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editTotalAmount}
                  onChange={(e) => setEditTotalAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#D4AF37] font-bold tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div>
                <label className="block text-[#B5B0A6] mb-1">ملاحظات الفاتورة</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#B5B0A6]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager-Only Delete Confirmation */}
      <ConfirmDeleteModal
        open={Boolean(isManager && deletingOrder)}
        title={`حذف فاتورة ${deletingOrder?.orderNumber || ''}`}
        description="هل أنت متأكد من حذف فاتورة البيع المباشر هذه نهائياً؟ لا يمكن التراجع عن الحذف بعد تنفيذه."
        checkboxLabel="إرجاع الكمية المباعة إلى المخزون المتاح تلقائياً"
        defaultCheckboxChecked
        loading={deletingBusy}
        onCancel={() => setDeletingOrder(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
