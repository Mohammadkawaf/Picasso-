import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2, ArrowRight, MapPin, AlertTriangle, Loader2, Wallet, Navigation } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import {
  RESERVATION_DURATION_HOURS,
  isProductVariantAvailable,
} from '../../config/storeConfig';
import { Reservation } from '../../types';
import { ReservationCountdown } from '../../components/common/ReservationCountdown';
import { buildGoogleMapsDirectionsUrl } from '../../utils/storeMaps';

export const ReserveProductPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    products,
    user,
    isAuthLoading,
    isSupabaseEnabled,
    storeSettings,
    createReservationRequest,
    createOrderFromReservation,
    showToast,
  } = useStore();

  const product = products.find((p) => p.id === id);
  const colorId = searchParams.get('colorId');
  const size = searchParams.get('size') || undefined;

  const selectedColor =
    product?.colors.find((c) => c.id === colorId) || product?.colors[0];

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || user.phone || '');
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
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(returnTo)}`} replace />;
  }

  if (!product || !selectedColor) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <p className="text-lg font-bold mb-4">لم يتم تحديد المنتج للحجز</p>
        <Link
          to="/products"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
        >
          تصفح المنتجات
        </Link>
      </div>
    );
  }

  const isAvailable = isProductVariantAvailable(product, selectedColor.id, size);

  if (!isAvailable && !confirmedReservation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#121216] border border-red-500/30 rounded-2xl p-8 space-y-4">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto stroke-[1.5]" />
          <h1 className="text-xl font-bold text-[#FAF8F5]">غير متوفر للحجز حالياً</h1>
          <p className="text-sm text-[#B5B0A6] leading-relaxed">
            عذراً، هذا المنتج{size ? ` (المقاس ${size})` : ''} غير متوفر في المخزون حالياً ولا يمكن إتمام حجزه.
          </p>
          <Link
            to={`/product/${product.id}`}
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
          >
            العودة لاختيار خيار متوفر
          </Link>
        </div>
      </div>
    );
  }

  if (confirmedReservation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-8 space-y-5 text-right">
          <div className="text-center space-y-3">
            <CheckCircle2 className="w-14 h-14 text-[#D4AF37] mx-auto stroke-[1.5]" />
            <h1 className="text-2xl font-bold text-[#FAF8F5]">تم تثبيت الحجز المجاني</h1>
            <p className="text-sm text-[#B5B0A6]">
              رقم الحجز المرجعي:{' '}
              <span className="text-[#D4AF37] font-bold tabular-nums" dir="ltr">
                {confirmedReservation.reservationNumber}
              </span>
            </p>
            <div className="pt-1 flex justify-center">
              <ReservationCountdown expiresAtUtc={confirmedReservation.expiresAtUtc} />
            </div>
          </div>

          <ul className="space-y-2.5 text-sm text-[#FAF8F5] bg-[#19191F] border border-white/[0.06] rounded-xl p-5 leading-relaxed">
            <li>
              • تم خصم قطعة واحدة مؤقتاً وحجزها لكِ لمدة{' '}
              <span className="text-[#D4AF37] font-bold">
                {RESERVATION_DURATION_HOURS} ساعة
              </span>{' '}
              (تنتهي بتاريخ{' '}
              <span dir="ltr" className="tabular-nums text-[#E5C76B]">
                {confirmedReservation.holdUntil}
              </span>
              ).
            </li>
            <li>• لا توجد أي رسوم للحجز.</li>
            <li>
              • يمكن استلام المنتج من عنوان المتجر:{' '}
              <span className="text-[#D4AF37] font-semibold">{storeSettings.officialPickupAddress}</span> خلال المهلة.
              <div className="mt-2">
                <a
                  href={buildGoogleMapsDirectionsUrl(storeSettings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>فتح موقع المتجر على خرائط جوجل</span>
                </a>
              </div>
            </li>
            <li>
              • أو تحويل قيمته عبر <span className="text-[#D4AF37] font-semibold">شام كاش</span> لتأكيد الشراء والاحتفاظ بحق الاستلام لاحقاً.
            </li>
          </ul>

          <div className="pt-2 flex flex-col gap-3">
            <button
              type="button"
              onClick={async () => {
                const order = await createOrderFromReservation(confirmedReservation.id);
                if (order) {
                  navigate(`/payment/${order.id}?submitted=1`);
                }
              }}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E5C76B] transition-colors"
            >
              <Wallet className="w-4 h-4" />
              <span>تحويل المبلغ عبر شام كاش لتأكيد الشراء</span>
            </button>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/account/reservations"
                className="flex-1 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/30 text-sm font-semibold text-[#D4AF37] inline-flex items-center justify-center"
              >
                عرض حجوزاتي
              </Link>
              <Link
                to="/"
                className="flex-1 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#19191F] border border-white/10 text-sm font-medium text-[#FAF8F5] inline-flex items-center justify-center"
              >
                العودة للرئيسية
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAvailable) {
      setError('عذراً، هذا المنتج أو المقاس غير متوفر حالياً ولا يمكن حجزه.');
      showToast('المنتج أو المقاس غير متوفر', 'error');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('يرجى إدخال الاسم الكامل ورقم الهاتف لتأكيد الحجز.');
      showToast('يرجى إكمال بيانات الحجز', 'error');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const res = await createReservationRequest({
        product,
        color: selectedColor,
        size,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        pickupBranch: storeSettings.officialPickupAddress,
      });
      if (res) {
        setConfirmedReservation(res);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 pb-24">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37] mb-6 min-h-[44px]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة للمنتج</span>
      </button>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-5">
          <CalendarClock className="w-6 h-6 text-[#D4AF37] shrink-0" />
          <div>
            <h1 className="text-xl font-bold text-[#FAF8F5]">
              حجز قطعة مجاناً لمدة {RESERVATION_DURATION_HOURS} ساعة
            </h1>
            <p className="text-xs text-[#B5B0A6] mt-0.5">
              لا توجد أي رسوم للحجز — تُحجز القطعة مؤقتاً من المخزون لمدة 24 ساعة حتى الاستلام أو الدفع عبر شام كاش.
            </p>
          </div>
        </div>

        {/* Product Summary */}
        <div className="flex items-center gap-4 p-4 rounded-xl bg-[#19191F] border border-white/[0.06]">
          <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0">
            <SafeImage
              src={product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[#FAF8F5] truncate">{product.name}</p>
            <p className="text-xs text-[#B5B0A6] mt-1">
              اللون: {selectedColor.name}
              {size ? ` · المقاس: ${size}` : ''}
            </p>
            <p className="text-sm font-bold text-[#D4AF37] mt-1 tabular-nums">
              {formatSYP(product.price)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
                placeholder="الاسم الكامل"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#B5B0A6]">رقم الهاتف *</label>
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

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#B5B0A6]">عنوان المتجر الرسمي للاستلام</span>
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/25 text-sm text-[#FAF8F5]">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>{storeSettings.officialPickupAddress}</span>
              </div>
              <a
                href={buildGoogleMapsDirectionsUrl(storeSettings)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>عرض على خرائط جوجل</span>
              </a>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? 'جاري تثبيت الحجز...' : 'تأكيد الحجز المجاني (24 ساعة)'}
          </button>
        </form>
      </div>
    </div>
  );
};
