import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Clock, XCircle, ArrowRight, Wallet } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { ReservationCountdown } from '../../components/common/ReservationCountdown';
import { ReservationStatus } from '../../types';
import { RESERVATION_DURATION_HOURS, STORE_OFFICIAL_ADDRESS } from '../../config/storeConfig';

const RES_STATUS: Record<ReservationStatus, { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }> = {
  active: { label: 'محجوز مجاناً', colorClass: 'text-[#D4AF37]', Icon: Clock },
  confirmed: { label: 'جاهز للاستلام', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  completed: { label: 'مكتمل', colorClass: 'text-sky-300', Icon: CheckCircle2 },
  cancelled: { label: 'ملغى', colorClass: 'text-red-400', Icon: XCircle },
  expired: { label: 'منتهي الصلاحية', colorClass: 'text-red-400', Icon: XCircle },
};

export const ReservationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { reservations, cancelReservation, createOrderFromReservation } = useStore();
  const [convertingId, setConvertingId] = useState<string | null>(null);

  const handleConvertToPurchase = async (reservationId: string) => {
    setConvertingId(reservationId);
    const createdOrder = await createOrderFromReservation(reservationId);
    setConvertingId(null);
    if (createdOrder) {
      navigate(`/payment/${createdOrder.id}?submitted=1`);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37] mb-2"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>حسابي الشخصي</span>
          </Link>
          <h1 className="text-2xl font-bold text-[#FAF8F5]">حجوزاتي</h1>
        </div>
        <span className="text-xs text-[#B5B0A6] tabular-nums">{reservations.length} حجوزات</span>
      </div>

      {reservations.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#121216] border border-white/[0.08] space-y-4">
          <CalendarClock className="w-12 h-12 text-[#7C776E] mx-auto" />
          <p className="text-base font-semibold text-[#FAF8F5]">لا توجد حجوزات حالياً</p>
          <p className="text-sm text-[#B5B0A6]">
            يمكنكِ حجز أي قطعة متوفرة مجاناً لمدة {RESERVATION_DURATION_HOURS} ساعة من صفحة تفاصيل المنتج.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
          >
            استعراض المنتجات
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {reservations.map((res) => {
            const meta = RES_STATUS[res.status] || RES_STATUS.active;
            const StatusIcon = meta.Icon;
            return (
              <article
                key={res.id}
                className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 flex flex-col sm:flex-row gap-4 justify-between"
              >
                <div className="flex gap-4 min-w-0">
                  <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#19191F] shrink-0">
                    <SafeImage
                      src={res.productImage}
                      alt={res.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5B0A6]">
                      <span className="font-bold text-[#FAF8F5] tabular-nums" dir="ltr">
                        {res.reservationNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${meta.colorClass}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        <span>{meta.label}</span>
                      </span>
                      {res.status === 'active' && res.expiresAtUtc && (
                        <>
                          <span aria-hidden="true">·</span>
                          <ReservationCountdown expiresAtUtc={res.expiresAtUtc} compact />
                        </>
                      )}
                    </div>
                    <Link
                      to={`/product/${res.productId}`}
                      className="block text-sm font-bold text-[#FAF8F5] hover:text-[#D4AF37] truncate"
                    >
                      {res.productName}
                    </Link>
                    <p className="text-xs text-[#B5B0A6]">
                      اللون: {res.colorName}
                      {res.size ? ` · المقاس: ${res.size}` : ''}
                    </p>
                    <p className="text-xs text-[#7C776E]">
                      {res.pickupBranch || STORE_OFFICIAL_ADDRESS} · صالح لمدة {res.durationHours || RESERVATION_DURATION_HOURS} ساعة (حتى{' '}
                      <span dir="ltr" className="tabular-nums">
                        {res.holdUntil}
                      </span>
                      )
                    </p>
                    <p className="text-[11px] text-[#B5B0A6]">
                      حجز مجاني بدون رسوم · يمكنكِ الاستلام خلال المهلة أو التحويل عبر شام كاش لتأكيد الشراء.
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0">
                  <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                    {formatSYP(res.unitPrice)}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {res.status === 'active' && (
                      <button
                        type="button"
                        disabled={convertingId === res.id}
                        onClick={() => handleConvertToPurchase(res.id)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>
                          {convertingId === res.id
                            ? 'جاري التحويل...'
                            : 'تحويل عبر شام كاش لتأكيد الشراء'}
                        </span>
                      </button>
                    )}
                    {(res.status === 'active' || res.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => cancelReservation(res.id)}
                        className="min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs font-medium text-[#B5B0A6] hover:text-red-400 hover:border-red-500/30 transition-colors"
                      >
                        إلغاء الحجز
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

