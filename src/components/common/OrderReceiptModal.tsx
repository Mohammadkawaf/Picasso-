import React from 'react';
import { Printer, X, MapPin } from 'lucide-react';
import { Order } from '../../types';
import { formatSYP } from '../../utils/currency';
import { STORE_OFFICIAL_ADDRESS } from '../../config/storeConfig';

const STATUS_AR: Record<Order['status'], string> = {
  pending: 'بانتظار الدفع',
  payment_review: 'بانتظار مراجعة التحويل',
  paid: 'مدفوع ومؤكد',
  payment_rejected: 'إيصال التحويل مرفوض',
  confirmed: 'قيد التجهيز',
  shipping: 'جاهز للاستلام / قيد التسليم',
  delivered: 'مكتمل ومسلّم',
  cancelled: 'ملغي',
};

interface OrderReceiptModalProps {
  order: Order | null;
  storeName?: string;
  pickupAddress?: string;
  onClose: () => void;
}

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  order,
  storeName = 'PICASSO – بيكاسو',
  pickupAddress = STORE_OFFICIAL_ADDRESS,
  onClose,
}) => {
  if (!order) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`وصل الطلب ${order.orderNumber}`}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print-modal-backdrop"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#121216] border border-[#D4AF37]/30 overflow-hidden shadow-2xl">
        {/* Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#0E0E12]">
          <span className="text-sm font-bold text-[#D4AF37]">معاينة وصل الطلب</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E5C76B] transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الوصل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الوصل"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#19191F] text-[#FAF8F5] flex items-center justify-center hover:text-[#D4AF37]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="print-receipt-area bg-white text-[#141416] p-6 sm:p-7 space-y-5 text-sm">
          <div className="text-center border-b border-neutral-200 pb-4 space-y-1">
            <h2 className="text-xl font-bold tracking-wide text-[#141416]">{storeName}</h2>
            <p className="text-xs text-neutral-600">للأحذية والحقائب النسائية الفاخرة</p>
            <p className="text-xs text-neutral-700 inline-flex items-center justify-center gap-1 pt-1">
              <MapPin className="w-3.5 h-3.5 text-[#b38f24]" />
              <span>{pickupAddress}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
            <div>
              <span className="block text-neutral-500">رقم الطلب المرجعي</span>
              <span className="font-bold text-[#141416] tabular-nums" dir="ltr">
                {order.orderNumber}
              </span>
            </div>
            <div>
              <span className="block text-neutral-500">التاريخ والوقت</span>
              <span className="font-semibold text-[#141416] tabular-nums" dir="ltr">
                {order.createdAt}
              </span>
            </div>
            <div>
              <span className="block text-neutral-500">اسم العميلة</span>
              <span className="font-semibold text-[#141416]">{order.customerName}</span>
            </div>
            <div>
              <span className="block text-neutral-500">رقم الهاتف</span>
              <span className="font-semibold text-[#141416] tabular-nums" dir="ltr">
                {order.customerPhone}
              </span>
            </div>
            <div className="col-span-2 pt-1 border-t border-neutral-200 flex items-center justify-between">
              <span className="text-neutral-500">
                حالة الطلب ({order.channel === 'in_store' ? 'مبيع مباشر بالمحل' : 'طلب إلكتروني'}):
              </span>
              <span className="font-bold text-[#141416]">{STATUS_AR[order.status]}</span>
            </div>
            {order.channel !== 'in_store' && (
              <div className="col-span-2 pt-1 border-t border-neutral-200 space-y-0.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">طريقة الاستلام:</span>
                  <span className="font-bold text-[#141416]">
                    {order.deliveryMethod === 'home_delivery' ? 'توصيل للمنزل / شحن' : 'استلام من المتجر'}
                  </span>
                </div>
                {order.deliveryMethod === 'home_delivery' && (
                  <p className="text-[11px] text-neutral-700">
                    عنوان التوصيل: {order.city} — {order.address}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-300 text-neutral-600">
                  <th className="py-2 font-semibold">المنتج</th>
                  <th className="py-2 font-semibold">التفاصيل</th>
                  <th className="py-2 font-semibold">الكمية</th>
                  <th className="py-2 font-semibold text-left">السعر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {order.items.map((item, idx) => (
                  <tr key={`${order.id}-rcp-${idx}`}>
                    <td className="py-2.5 font-semibold text-[#141416]">{item.productName}</td>
                    <td className="py-2.5 text-neutral-600">
                      {item.colorName}
                      {item.size ? ` · مقاس ${item.size}` : ''}
                    </td>
                    <td className="py-2.5 tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 font-semibold text-left tabular-nums">
                      {formatSYP(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {order.deliveryMethod === 'home_delivery' && (
            <div className="flex items-center justify-between text-xs text-neutral-700 border-t border-neutral-200 pt-2.5">
              <span>أجرة التوصيل ({order.city})</span>
              <span className="font-semibold tabular-nums">
                {Number(order.deliveryFeeSyp || 0) > 0
                  ? formatSYP(Number(order.deliveryFeeSyp))
                  : 'مجاني'}
              </span>
            </div>
          )}

          <div className="border-t-2 border-neutral-900 pt-3 flex items-center justify-between">
            <span className="font-bold text-base">الإجمالي المستحق</span>
            <span className="font-bold text-lg text-[#b38f24] tabular-nums">
              {formatSYP(order.totalAmount)}
            </span>
          </div>

          <div className="text-center text-[11px] text-neutral-500 pt-2 border-t border-neutral-200">
            {order.deliveryMethod === 'home_delivery'
              ? `شكراً لاختياركِ ${storeName} — يتم التوصيل إلى العنوان المذكور بعد تأكيد عملية الدفع.`
              : `شكراً لاختياركِ ${storeName} — يرجى إبراز رقم الطلب عند الاستلام من المتجر.`}
          </div>
        </div>
      </div>
    </div>
  );
};
