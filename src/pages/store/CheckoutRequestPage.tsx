import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight, MapPin, Loader2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { STORE_OFFICIAL_ADDRESS } from '../../config/storeConfig';

export const CheckoutRequestPage: React.FC = () => {
  const { cart, user, isAuthLoading, isSupabaseEnabled, createOrderRequest, showToast } = useStore();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'حلب');
  const [address, setAddress] = useState(user?.address || '');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || user.phone || '');
      setCity((prev) => prev || user.city || 'حلب');
      setAddress((prev) => prev || user.address || '');
    }
  }, [user]);

  if (isSupabaseEnabled && isAuthLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
        <p className="text-sm text-[#B5B0A6]">جاري التحقق من الحساب...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent('/checkout')}`} replace />;
  }

  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-[#7C776E] mx-auto" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">سلة المشتريات فارغة</h1>
        <p className="text-sm text-[#B5B0A6]">
          أضيفي منتجاً واحداً على الأقل لمتابعة مسار الطلب.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
        >
          تصفح المنتجات
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('يرجى تعبئة الاسم الكامل ورقم الهاتف للمتابعة.');
      showToast('يرجى إدخال الاسم ورقم الهاتف', 'error');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const order = await createOrderRequest({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        city,
        address: address.trim() || `استلام من المتجر — ${STORE_OFFICIAL_ADDRESS}`,
        notes: notes.trim() || undefined,
        items: cart,
      });
      if (order) {
        navigate(`/payment/${order.id}?submitted=1`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37] mb-6 min-h-[44px]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>رجوع</span>
      </button>

      <h1 className="text-2xl font-bold text-[#FAF8F5] mb-2">إتمام الطلب والانتقال للدفع</h1>
      <p className="text-sm text-[#B5B0A6] mb-8">
        أكّدي بيانات التواصل لتسجيل طلبكِ والانتقال مباشرة إلى نافذة الدفع عبر شام كاش — الاستلام الأساسي من متجر PICASSO الرسمي.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-[#D4AF37]">بيانات المستلمة والاستلام</h2>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">الاسم الكامل *</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثال: سارة الأحمد"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">رقم الهاتف (واتساب) *</label>
              <input
                type="tel"
                dir="ltr"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="09XX XXX XXX"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/25 flex items-start gap-2.5 text-xs text-[#FAF8F5]">
            <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#D4AF37] mb-0.5">الاستلام الأساسي من المتجر</p>
              <p className="text-[#B5B0A6]">{STORE_OFFICIAL_ADDRESS}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">المحافظة</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="حلب">حلب</option>
                <option value="دمشق">دمشق</option>
                <option value="ريف دمشق">ريف دمشق</option>
                <option value="حمص">حمص</option>
                <option value="اللاذقية">اللاذقية</option>
                <option value="طرطوس">طرطوس</option>
                <option value="حماة">حماة</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">عنوان إضافي (اختياري)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="يُترك فارغاً للاستلام المباشر من المتجر"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#B5B0A6]">ملاحظات إضافية (اختياري)</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="الوقت المفضل للاستلام أو أي تعليمات أخرى"
              className="w-full p-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? 'جاري تسجيل الطلب...' : 'تأكيد الطلب والانتقال للدفع عبر شام كاش'}
          </button>
        </form>

        {/* Summary */}
        <div className="lg:col-span-5 bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#FAF8F5]">ملخص الطلب</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {cart.map((item) => (
              <div key={item.id} className="flex items-center gap-3 pb-3 border-b border-white/[0.06]">
                <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#19191F] shrink-0">
                  <SafeImage
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#FAF8F5] truncate">{item.product.name}</p>
                  <p className="text-xs text-[#B5B0A6]">
                    {item.selectedColor.name}
                    {item.selectedSize ? ` · مقاس ${item.selectedSize}` : ''} · ×{item.quantity}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#D4AF37] tabular-nums shrink-0">
                  {formatSYP(item.product.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between text-base font-bold">
            <span className="text-[#FAF8F5]">الإجمالي المستحق</span>
            <span className="text-[#D4AF37] tabular-nums">{formatSYP(subtotal)}</span>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-start gap-2 text-xs text-[#B5B0A6]">
            <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <span>
              عنوان متجر PICASSO الرسمي: <strong className="text-[#FAF8F5]">{STORE_OFFICIAL_ADDRESS}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
