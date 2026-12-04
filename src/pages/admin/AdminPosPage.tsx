import React, { useMemo, useState } from 'react';
import { Search, Store, CheckCircle2, Printer, Plus, Minus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order, Product } from '../../types';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { OrderReceiptModal } from '../../components/common/OrderReceiptModal';

export const AdminPosPage: React.FC = () => {
  const { products, orders, storeSettings, recordInStoreSale, showToast } = useStore();

  const [query, setQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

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

  const handleSelectProduct = (prod: Product) => {
    setSelectedProduct(prod);
    const firstAvailable = prod.variants?.find((v) => v.availableQuantity > 0);
    setSelectedVariantId(firstAvailable?.id || prod.variants?.[0]?.id || '');
    setQuantity(1);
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
    setSubmitting(true);
    try {
      const created = await recordInStoreSale({
        variantId: chosenVariant.id,
        quantity,
        customerName: customerName.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      if (created) {
        setReceiptOrder(created);
        setQuantity(1);
        setCustomerName('');
        setCustomerPhone('');
        setNotes('');
      }
    } finally {
      setSubmitting(false);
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
            تسجيل المبيعات المباشرة في فرع ({storeSettings.officialPickupAddress}) مع خصم تلقائي فوري من المخزون.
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
                  <p className="text-xs text-[#D4AF37] font-bold tabular-nums mt-0.5">
                    {formatSYP(activeProduct.price)}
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
                <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
                  {formatSYP(activeProduct.price * quantity)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || !chosenVariant || chosenVariant.availableQuantity < quantity}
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
                  <th className="py-3 px-4 font-semibold">الوصل</th>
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
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-[#FAF8F5] inline-flex items-center gap-1.5 hover:border-[#D4AF37]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة</span>
                      </button>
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
    </div>
  );
};
