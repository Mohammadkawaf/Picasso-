import React from 'react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { ReservationStatus } from '../../types';
import { ReservationCountdown } from '../../components/common/ReservationCountdown';

const RES_OPTIONS: { value: ReservationStatus; label: string }[] = [
  { value: 'active', label: 'محجوز مجاناً' },
  { value: 'confirmed', label: 'جاهز للاستلام' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'cancelled', label: 'ملغى' },
  { value: 'expired', label: 'منتهي الصلاحية' },
];

export const AdminReservationsPage: React.FC = () => {
  const { reservations, updateReservationStatus } = useStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الحجوزات</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          متابعة الحجوزات المجانية للعميلات لمدة 24 ساعة في متجر حلب – سيف الدولة.
        </p>
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">رقم الحجز</th>
                <th className="py-3.5 px-4 font-semibold">المنتج</th>
                <th className="py-3.5 px-4 font-semibold">العميلة ومكان الاستلام</th>
                <th className="py-3.5 px-4 font-semibold">صالح حتى</th>
                <th className="py-3.5 px-4 font-semibold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {reservations.map((res) => (
                <tr key={res.id}>
                  <td className="py-3.5 px-4 text-xs font-bold text-[#FAF8F5] tabular-nums whitespace-nowrap" dir="ltr">
                    {res.reservationNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-sm font-medium text-[#FAF8F5]">{res.productName}</p>
                    <p className="text-xs text-[#D4AF37] tabular-nums">
                      {res.colorName}
                      {res.size ? ` · مقاس ${res.size}` : ''} · {formatSYP(res.unitPrice)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">
                    <p className="text-[#FAF8F5] font-medium">{res.customerName}</p>
                    <p>{res.pickupBranch}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#7C776E] tabular-nums whitespace-nowrap space-y-1">
                    <div dir="ltr">{res.holdUntil}</div>
                    {res.status === 'active' && res.expiresAtUtc && (
                      <ReservationCountdown expiresAtUtc={res.expiresAtUtc} compact />
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      value={res.status}
                      onChange={(e) =>
                        updateReservationStatus(res.id, e.target.value as ReservationStatus)
                      }
                      aria-label={`تغيير حالة الحجز ${res.reservationNumber}`}
                      className="h-9 px-2.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                    >
                      {RES_OPTIONS.map((opt) => (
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
