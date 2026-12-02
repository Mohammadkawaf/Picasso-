import React, { useState } from 'react';
import { MessageCircle, Copy, Check, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { Order, OrderStatus } from '../../types';
import {
  buildWhatsAppPaymentConfirmationUrl,
  formatWhatsAppPaymentConfirmationText,
} from '../../config/storeConfig';

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'بانتظار الدفع' },
  { value: 'payment_review', label: 'بانتظار مراجعة الدفع' },
  { value: 'paid', label: 'مدفوع' },
  { value: 'payment_rejected', label: 'مرفوض إثبات الدفع' },
  { value: 'confirmed', label: 'مؤكد' },
  { value: 'shipping', label: 'قيد التوصيل' },
  { value: 'delivered', label: 'تم التسليم' },
  { value: 'cancelled', label: 'ملغى' },
];

export const AdminOrdersPage: React.FC = () => {
  const { orders, updateOrderStatus, showToast } = useStore();
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [whatsAppOrder, setWhatsAppOrder] = useState<Order | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  const filtered =
    filterStatus === 'all' ? orders : orders.filter((o) => o.status === filterStatus);

  const handleCopyWhatsApp = async (order: Order) => {
    const text = formatWhatsAppPaymentConfirmationText(order);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedWa(true);
    showToast('تم نسخ رسالة تأكيد الواتساب', 'success');
    setTimeout(() => setCopiedWa(false), 2200);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الطلبات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة طلبات الشراء وتحديث حالة الطلب وإرسال تأكيد الواتساب للعميلة.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              filterStatus === 'all'
                ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
            }`}
          >
            الكل ({orders.length})
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilterStatus(opt.value)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                filterStatus === opt.value
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">رقم الطلب</th>
                <th className="py-3.5 px-4 font-semibold">العميلة</th>
                <th className="py-3.5 px-4 font-semibold">المحافظة والعنوان</th>
                <th className="py-3.5 px-4 font-semibold">الإجمالي (SYP)</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
                <th className="py-3.5 px-4 font-semibold">واتساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((ord) => (
                <tr key={ord.id}>
                  <td className="py-3.5 px-4 text-xs font-bold text-[#FAF8F5] tabular-nums whitespace-nowrap" dir="ltr">
                    {ord.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-sm font-medium text-[#FAF8F5]">{ord.customerName}</p>
                    <p className="text-xs text-[#7C776E] tabular-nums" dir="ltr">
                      {ord.customerPhone}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">
                    {ord.city} — {ord.address}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-bold text-[#D4AF37] tabular-nums whitespace-nowrap">
                    {formatSYP(ord.totalAmount)}
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={ord.status}
                      onChange={(e) =>
                        updateOrderStatus(ord.id, e.target.value as OrderStatus)
                      }
                      aria-label={`تغيير حالة الطلب ${ord.orderNumber}`}
                      className="h-9 px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => setWhatsAppOrder(ord)}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>رسالة واتساب</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* WhatsApp Confirmation Modal */}
      {whatsAppOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="رسالة تأكيد واتساب للعميلة"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-bold text-[#FAF8F5]">
                  رسالة تأكيد واتساب — {whatsAppOrder.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppOrder(null)}
                aria-label="إغلاق نافذة الواتساب"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#FAF8F5] bg-[#19191F] border border-white/[0.08] rounded-xl p-4 max-h-64 overflow-y-auto">
              {formatWhatsAppPaymentConfirmationText(whatsAppOrder)}
            </pre>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyWhatsApp(whatsAppOrder)}
                className="min-h-[42px] px-4 rounded-xl bg-[#19191F] border border-white/15 text-xs font-semibold text-[#FAF8F5] inline-flex items-center gap-2 hover:border-[#D4AF37]"
              >
                {copiedWa ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#D4AF37]" />
                    <span>نسخ رسالة الواتساب</span>
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppPaymentConfirmationUrl(whatsAppOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-emerald-500 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال عبر واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

