import React from 'react';
import { useOutletContext } from 'react-router-dom';
import { Plus, Minus, Lock } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AdminRole } from '../../types';
import { SHOE_SIZES } from '../../data/categories';

export const AdminInventoryPage: React.FC = () => {
  const { role } = useOutletContext<{ role: AdminRole }>();
  const { products, adjustProductStock } = useStore();
  const isManager = role === 'manager';

  const adjustStock = (productId: string, delta: number) => {
    if (!isManager) return;
    void adjustProductStock(productId, delta);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">
            إدارة الألوان والمقاسات والمخزون
          </h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            متابعة سريعة لتوفر الألوان والمقاسات الرقمية للأحذية وتحديث كميات المخزون.
          </p>
        </div>

        {!isManager && (
          <div className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#121216] border border-white/10 text-xs text-[#B5B0A6] self-start">
            <Lock className="w-4 h-4 text-[#D4AF37]" />
            <span>تعديل كميات المخزون متاح للمدير العام فقط</span>
          </div>
        )}
      </div>

      {/* Standard Size Reference */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-[#D4AF37]">مقاسات الأحذية القياسية المعتمدة</h2>
          <p className="text-xs text-[#B5B0A6] mt-0.5">
            تُطبق المقاسات الرقمية على كافة تصنيفات الأحذية تلقائياً، بينما تُعفى الحقائب إلا عند الحاجة.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {SHOE_SIZES.map((s) => (
            <span
              key={s}
              className="w-10 h-10 rounded-lg bg-[#19191F] border border-white/10 text-xs font-bold text-[#FAF8F5] flex items-center justify-center tabular-nums"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#16161B] border-b border-white/[0.08] text-xs text-[#B5B0A6]">
              <tr>
                <th className="py-3.5 px-4 font-semibold">المنتج</th>
                <th className="py-3.5 px-4 font-semibold">الألوان المتاحة</th>
                <th className="py-3.5 px-4 font-semibold">المقاسات</th>
                <th className="py-3.5 px-4 font-semibold">
                  {isManager ? 'تعديل الكمية' : 'الكمية المتوفرة'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#FAF8F5]">{p.name}</p>
                    <p className="text-xs text-[#7C776E]">{p.categoryName}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.colors.map((c) => (
                        <span key={c.id} className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6]">
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.name}</span>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#B5B0A6] tabular-nums">
                    {p.sizes && p.sizes.length > 0 ? p.sizes.join(' · ') : 'مقاس قياسي (بدون أرقام)'}
                  </td>
                  <td className="py-3.5 px-4">
                    {isManager ? (
                      <div className="inline-flex items-center gap-2 bg-[#19191F] border border-white/10 rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => adjustStock(p.id, -1)}
                          aria-label={`إنقاص مخزون ${p.name}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.06]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[36px] text-center text-xs font-bold text-[#D4AF37] tabular-nums">
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustStock(p.id, 1)}
                          aria-label={`زيادة مخزون ${p.name}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/[0.06]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                        {p.stock} قطعة
                      </span>
                    )}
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
