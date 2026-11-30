import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { OrderStatus } from '../../types';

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
  const { orders, updateOrderStatus } = useStore();
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');

  const filtered =
    filterStatus === 'all' ? orders : orders.filter((o) => o.status === filterStatus);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الطلبات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة طلبات الشراء وتحديث حالة التوصيل.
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
