import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';

export const AdminCustomersPage: React.FC = () => {
  const { customers } = useStore();
  const [query, setQuery] = useState('');

  const filtered = customers.filter(
    (c) =>
      c.fullName.includes(query.trim()) ||
      c.city.includes(query.trim()) ||
      c.phone.includes(query.trim())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة العملاء</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          سجل العميلات المسجلات وإجمالي المشتريات بالليرة السورية.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحثي بالاسم، المدينة، أو رقم الهاتف..."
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
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((cust) => (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
