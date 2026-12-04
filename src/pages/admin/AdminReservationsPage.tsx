import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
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
  const { reservations, storeSettings, updateReservationStatus } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reservations.filter((res) => {
      if (statusFilter !== 'all' && res.status !== statusFilter) return false;
      if (!q) return true;
      return (
        res.reservationNumber.toLowerCase().includes(q) ||
        res.customerName.toLowerCase().includes(q) ||
        res.customerPhone.toLowerCase().includes(q) ||
        res.productName.toLowerCase().includes(q)
      );
    });
  }, [reservations, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة الحجوزات</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة الحجوزات المجانية للعميلات لمدة {storeSettings.reservationDurationHours} ساعة في{' '}
            {storeSettings.officialPickupAddress}.
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث برقم الحجز أو اسم العميلة أو الهاتف..."
              className="w-full h-10 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-xs sm:text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                  : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
              }`}
            >
              الكل ({reservations.length})
            </button>
            {RES_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  statusFilter === opt.value
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                    : 'bg-[#121216] border border-white/10 text-[#B5B0A6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#7C776E]">
                    لا توجد حجوزات مطابقة للبحث أو الفلتر المحدد.
                  </td>
                </tr>
              ) : (
                filtered.map((res) => (
                  <tr key={res.id}>
                    <td
                      className="py-3.5 px-4 text-xs font-bold text-[#FAF8F5] tabular-nums whitespace-nowrap"
                      dir="ltr"
                    >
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
                      <p className="text-[11px] text-[#7C776E] tabular-nums" dir="ltr">
                        {res.customerPhone}
                      </p>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
