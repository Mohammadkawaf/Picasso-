import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight, MapPin, Loader2, Truck, Store, Info } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { DeliveryMethod } from '../../types';
import {
  getGovernorateDeliveryConfig,
  normalizeDeliveryConfig,
} from '../../config/storeConfig';

export const CheckoutRequestPage: React.FC = () => {
  const { cart, user, isAuthLoading, isSupabaseEnabled, storeSettings, createOrderRequest, showToast } = useStore();
  const navigate = useNavigate();

  const deliveryConfig = useMemo(
    () => normalizeDeliveryConfig(storeSettings.deliveryConfig),
    [storeSettings.deliveryConfig]
  );

  const enabledGovernorates = useMemo(
    () => deliveryConfig.governorates.filter((g) => g.enabled),
    [deliveryConfig.governorates]
  );

  const isDeliveryAvailable = deliveryConfig.enabled && enabledGovernorates.length > 0;

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('pickup');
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

  // If manager disables delivery globally while user is on checkout, lock back to store pickup
  useEffect(() => {
    if (!isDeliveryAvailable && deliveryMethod === 'home_delivery') {
      setDeliveryMethod('pickup');
    }
  }, [isDeliveryAvailable, deliveryMethod]);

  // When home delivery is selected, ensure selected city is one of the enabled governorates
  useEffect(() => {
    if (deliveryMethod === 'home_delivery' && enabledGovernorates.length > 0) {
      const currentEnabled = enabledGovernorates.some((g) => g.name.trim() === city.trim());
      if (!currentEnabled) {
        setCity(enabledGovernorates[0].name);
      }
    }
  }, [deliveryMethod, enabledGovernorates, city]);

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
  const selectedGov = getGovernorateDeliveryConfig(deliveryConfig, city);
  const activeDeliveryFee =
    deliveryMethod === 'home_delivery' && isDeliveryAvailable && selectedGov?.enabled
      ? Math.max(0, Math.round(selectedGov.feeSyp || 0))
      : 0;
  const totalAmount = subtotal + activeDeliveryFee;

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

    const effectiveMethod: DeliveryMethod =
      deliveryMethod === 'home_delivery' && isDeliveryAvailable ? 'home_delivery' : 'pickup';

    if (effectiveMethod === 'home_delivery') {
      if (!selectedGov || !selectedGov.enabled) {
        setError(`التوصيل إلى محافظة ${city} غير متاح حالياً.`);
        showToast('يرجى اختيار محافظة متاحة للتوصيل', 'error');
        return;
      }
      if (address.trim().length < 5) {
        setError('يرجى إدخال عنوان التوصيل التفصيلي (الحي، الشارع، رقم البناء أو علامة مميزة).');
        showToast('عنوان التوصيل التفصيلي مطلوب', 'error');
        return;
      }
    }

    setError('');
    setIsSubmitting(true);
    try {
      const order = await createOrderRequest({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        city,
        address:
          effectiveMethod === 'home_delivery'
            ? address.trim()
            : address.trim() || `استلام من المتجر — ${storeSettings.officialPickupAddress}`,
        notes: notes.trim() || undefined,
        items: cart,
        deliveryMethod: effectiveMethod,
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
        اختاري طريقة الاستلام المناسبة وأكّدي بيانات التواصل لتسجيل طلبكِ والانتقال مباشرة إلى الدفع عبر شام كاش.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-[#D4AF37]">طريقة الاستلام</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Store Pickup Option */}
            <button
              type="button"
              onClick={() => setDeliveryMethod('pickup')}
              className={`text-right p-4 rounded-xl border transition-colors space-y-1.5 ${
                deliveryMethod === 'pickup'
                  ? 'bg-[#D4AF37]/10 border-[#D4AF37]'
                  : 'bg-[#19191F] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#FAF8F5]">
                  <Store className="w-4 h-4 text-[#D4AF37]" />
                  <span>استلام من المتجر</span>
                </span>
                <span className="text-xs font-semibold text-emerald-300">مجاني</span>
              </div>
              <p className="text-[11px] text-[#B5B0A6] leading-relaxed">
                {storeSettings.officialPickupAddress}
              </p>
            </button>

            {/* Home Delivery Option — Always visible; locked with «غير متاح حالياً» when disabled */}
            <button
              type="button"
              disabled={!isDeliveryAvailable}
              onClick={() => {
                if (isDeliveryAvailable) setDeliveryMethod('home_delivery');
              }}
              className={`text-right p-4 rounded-xl border transition-colors space-y-1.5 ${
                !isDeliveryAvailable
                  ? 'bg-[#141418] border-white/[0.06] opacity-65 cursor-not-allowed'
                  : deliveryMethod === 'home_delivery'
                  ? 'bg-[#D4AF37]/10 border-[#D4AF37]'
                  : 'bg-[#19191F] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#FAF8F5]">
                  <Truck className={`w-4 h-4 ${isDeliveryAvailable ? 'text-[#D4AF37]' : 'text-[#7C776E]'}`} />
                  <span>توصيل للمنزل / شحن</span>
                </span>
                {!isDeliveryAvailable ? (
                  <span className="text-[11px] font-semibold text-amber-300">غير متاح حالياً</span>
                ) : (
                  <span className="text-xs font-semibold text-[#D4AF37]">
                    {selectedGov?.enabled
                      ? selectedGov.feeSyp > 0
                        ? formatSYP(selectedGov.feeSyp)
                        : 'مجاني'
                      : 'حسب المحافظة'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#B5B0A6] leading-relaxed">
                {isDeliveryAvailable
                  ? 'التوصيل بعد تأكيد الدفع عبر شام كاش إلى المحافظات المفعّلة.'
                  : 'خدمة التوصيل للمنازل متوقفة مؤقتاً — يمكنكِ الاستلام مباشرة من المتجر.'}
              </p>
            </button>
          </div>

          <h2 className="text-base font-bold text-[#D4AF37] pt-2 border-t border-white/[0.06]">
            {deliveryMethod === 'home_delivery' ? 'بيانات المستلمة وعنوان التوصيل' : 'بيانات المستلمة'}
          </h2>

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

          {deliveryMethod === 'pickup' ? (
            <div className="p-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/25 flex items-start gap-2.5 text-xs text-[#FAF8F5]">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#D4AF37] mb-0.5">عنوان الاستلام الرسمي من المتجر</p>
                <p className="text-[#B5B0A6]">{storeSettings.officialPickupAddress}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5B0A6]">المحافظة *</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  >
                    {deliveryConfig.governorates.map((gov) => (
                      <option key={gov.name} value={gov.name} disabled={!gov.enabled}>
                        {gov.enabled
                          ? `${gov.name} — ${gov.feeSyp > 0 ? formatSYP(gov.feeSyp) : 'مجاني'}`
                          : `${gov.name} — غير متاح حالياً`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#B5B0A6]">أجرة التوصيل لهذه المحافظة</label>
                  <div className="h-11 px-3.5 rounded-xl bg-[#0E0E12] border border-[#D4AF37]/25 flex items-center justify-between text-sm">
                    <span className="font-bold text-[#D4AF37] tabular-nums">
                      {activeDeliveryFee > 0 ? formatSYP(activeDeliveryFee) : 'مجاني'}
                    </span>
                    {selectedGov?.note && (
                      <span className="text-[11px] text-[#B5B0A6] truncate max-w-[60%]">
                        {selectedGov.note}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#B5B0A6]">
                  عنوان التوصيل التفصيلي *
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="الحي، الشارع، رقم البناء والطابق أو أقرب علامة مميزة"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {deliveryConfig.generalNote && (
                <div className="p-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/20 flex items-start gap-2 text-xs text-[#B5B0A6]">
                  <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{deliveryConfig.generalNote}</p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#B5B0A6]">ملاحظات إضافية (اختياري)</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                deliveryMethod === 'home_delivery'
                  ? 'الوقت المناسب للتوصيل أو تعليمات إضافية للمندوب'
                  : 'الوقت المفضل للاستلام أو أي تعليمات أخرى'
              }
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

          <div className="space-y-2 pt-2 text-xs">
            <div className="flex items-center justify-between text-[#B5B0A6]">
              <span>قيمة المنتجات</span>
              <span className="tabular-nums text-[#FAF8F5]">{formatSYP(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-[#B5B0A6]">
              <span>
                {deliveryMethod === 'home_delivery' ? `أجرة التوصيل (${city})` : 'الاستلام من المتجر'}
              </span>
              <span className={`tabular-nums font-semibold ${activeDeliveryFee > 0 ? 'text-[#D4AF37]' : 'text-emerald-300'}`}>
                {activeDeliveryFee > 0 ? formatSYP(activeDeliveryFee) : 'مجاني'}
              </span>
            </div>
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-base font-bold">
              <span className="text-[#FAF8F5]">الإجمالي المستحق</span>
              <span className="text-[#D4AF37] tabular-nums">{formatSYP(totalAmount)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-start gap-2 text-xs text-[#B5B0A6]">
            <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <span>
              لا يتم خصم الكمية من المخزون أو بدء التجهيز/التوصيل إلا بعد تأكيد عملية الدفع عبر شام كاش من قِبل الإدارة.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
