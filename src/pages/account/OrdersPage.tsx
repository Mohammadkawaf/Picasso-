import React from 'react';
import { Link } from 'react-router-dom';
import { Package, CheckCircle2, Clock, Truck, XCircle, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { OrderStatus } from '../../types';

const STATUS_META: Record<OrderStatus, { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }> = {
  pending: { label: 'بانتظار تأكيد الدفع', colorClass: 'text-amber-300', Icon: Clock },
  payment_review: { label: 'بانتظار مراجعة الدفع', colorClass: 'text-[#E5C76B]', Icon: Clock },
  paid: { label: 'مدفوع', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  payment_rejected: { label: 'مرفوض إثبات الدفع', colorClass: 'text-red-400', Icon: XCircle },
  confirmed: { label: 'مؤكد', colorClass: 'text-[#D4AF37]', Icon: CheckCircle2 },
  shipping: { label: 'قيد التوصيل', colorClass: 'text-sky-300', Icon: Truck },
  delivered: { label: 'تم التسليم', colorClass: 'text-emerald-400', Icon: CheckCircle2 },
  cancelled: { label: 'ملغى', colorClass: 'text-red-400', Icon: XCircle },
};

export const OrdersPage: React.FC = () => {
  const { orders } = useStore();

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
          <h1 className="text-2xl font-bold text-[#FAF8F5]">طلباتي</h1>
        </div>
        <span className="text-xs text-[#B5B0A6] tabular-nums">{orders.length} طلبات</span>
      </div>

      {orders.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#121216] border border-white/[0.08] space-y-4">
          <Package className="w-12 h-12 text-[#7C776E] mx-auto" />
          <p className="text-base font-semibold text-[#FAF8F5]">لا توجد طلبات مسجلة حتى الآن</p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
          >
            ابدئي التسوق الآن
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = STATUS_META[order.status];
            const StatusIcon = meta.Icon;
            return (
              <article
                key={order.id}
                className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-[#FAF8F5] tabular-nums" dir="ltr">
                      {order.orderNumber}
                    </span>
                    <span className="text-[#7C776E]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#B5B0A6] tabular-nums" dir="ltr">
                      {order.createdAt}
                    </span>
                  </div>

                  <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.colorClass}`}>
                    <StatusIcon className="w-4 h-4" />
                    <span>{meta.label}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {order.items.map((item, idx) => (
                    <div key={`${order.id}-${idx}`} className="flex items-center gap-3">
                      <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#19191F] shrink-0">
                        <SafeImage
                          src={item.image}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#FAF8F5] truncate">
                          {item.productName}
                        </p>
                        <p className="text-xs text-[#B5B0A6]">
                          {item.colorName}
                          {item.size ? ` · مقاس ${item.size}` : ''} · الكمية: {item.quantity}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#D4AF37] tabular-nums shrink-0">
                        {formatSYP(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5 text-[#B5B0A6]">
                    <p>
                      <span className="text-[#D4AF37] font-semibold">
                        {order.deliveryMethod === 'home_delivery' ? 'توصيل للمنزل' : 'استلام من المتجر'}
                      </span>
                      {order.deliveryMethod === 'home_delivery' && (
                        <>
                          {' '}· أجرة التوصيل:{' '}
                          <span className={Number(order.deliveryFeeSyp || 0) > 0 ? 'text-[#FAF8F5] tabular-nums' : 'text-emerald-300'}>
                            {Number(order.deliveryFeeSyp || 0) > 0
                              ? formatSYP(Number(order.deliveryFeeSyp))
                              : 'مجاني'}
                          </span>
                        </>
                      )}
                    </p>
                    <p>العنوان: {order.city} — {order.address}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[#B5B0A6]">الإجمالي:</span>
                      <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                        {formatSYP(order.totalAmount)}
                      </span>
                    </div>
                    <Link
                      to={`/payment/${order.id}`}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center transition-colors ${
                        order.status === 'pending' ||
                        order.status === 'payment_rejected' ||
                        order.status === 'payment_review'
                          ? 'bg-[#19191F] border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C]'
                          : 'bg-[#19191F] border border-white/10 text-[#FAF8F5] hover:border-[#D4AF37] hover:text-[#D4AF37]'
                      }`}
                    >
                      {order.status === 'pending'
                        ? 'إتمام الدفع عبر شام كاش'
                        : order.status === 'payment_review'
                        ? 'متابعة حالة الدفع'
                        : order.status === 'payment_rejected'
                        ? 'إعادة إرسال إثبات الدفع'
                        : 'تفاصيل الطلب'}
                    </Link>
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
