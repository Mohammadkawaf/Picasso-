import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Search, ShieldCheck, UserPlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { AdminRole } from '../../types';

export const AdminCustomersPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { customers, staffMembers, assignStaffByEmail } = useStore();
  const [query, setQuery] = useState('');
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const isManager = role === 'manager';

  const filtered = customers.filter(
    (c) =>
      c.fullName.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.email.toLowerCase().includes(query.trim().toLowerCase()) ||
      c.city.includes(query.trim()) ||
      c.phone.includes(query.trim())
  );

  const staffByEmail = new Map(
    staffMembers.map((s) => [s.email.toLowerCase(), s])
  );

  const handlePromote = async (cust: (typeof customers)[number]) => {
    if (!isManager || !cust.email || cust.email === '—') return;
    setPromotingId(cust.id);
    try {
      await assignStaffByEmail({
        email: cust.email,
        fullName: cust.fullName,
        phone: cust.phone !== '—' ? cust.phone : undefined,
        role: 'supervisor',
      });
    } finally {
      setPromotingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة العملاء</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          سجل العميلات المسجلات وإجمالي المشتريات بالليرة السورية، مع إمكانية ترقية أي حساب إلى مشرف من هنا للمدير العام.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحثي بالاسم، البريد، المدينة، أو الهاتف..."
          className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">العميلة</th>
                <th className="py-3.5 px-4 font-semibold">الهاتف</th>
                <th className="py-3.5 px-4 font-semibold">المحافظة</th>
                <th className="py-3.5 px-4 font-semibold">عدد الطلبات</th>
                <th className="py-3.5 px-4 font-semibold">إجمالي الإنفاق</th>
                {isManager && <th className="py-3.5 px-4 font-semibold">الصلاحية</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((cust) => {
                const staffEntry = staffByEmail.get(cust.email.toLowerCase());
                return (
                  <tr key={cust.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#FAF8F5]">{cust.fullName}</p>
                      <p className="text-xs text-[#7C776E]" dir="ltr">
                        {cust.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6] tabular-nums" dir="ltr">
                      {cust.phone}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#B5B0A6]">{cust.city}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#FAF8F5] tabular-nums">
                      {cust.ordersCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-[#D4AF37] tabular-nums">
                      {formatSYP(cust.totalSpent)}
                    </td>
                    {isManager && (
                      <td className="py-3.5 px-4">
                        {staffEntry ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {staffEntry.role === 'manager' ? 'مدير عام' : 'مشرف حالي'}
                            </span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={promotingId === cust.id || !cust.email || cust.email === '—'}
                            onClick={() => void handlePromote(cust)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 hover:bg-[#D4AF37] hover:text-[#0A0A0C] disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{promotingId === cust.id ? 'جاري الترقية...' : 'ترقية لمشرف'}</span>
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
