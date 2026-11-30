import React from 'react';
import { Link } from 'react-router-dom';
import { FolderTree, ArrowLeft } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const AdminCategoriesPage: React.FC = () => {
  const { categories, products } = useStore();

  const shoes = categories.filter((c) => c.group === 'shoes');
  const bags = categories.filter((c) => c.group === 'bags');

  const renderGroup = (title: string, items: typeof categories) => (
    <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-5 space-y-4">
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
        <FolderTree className="w-4 h-4 text-[#D4AF37]" />
        <h2 className="text-base font-bold text-[#FAF8F5]">{title}</h2>
      </div>
      <div className="divide-y divide-white/[0.06]">
        {items.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#FAF8F5]">{cat.name}</p>
                <p className="text-xs text-[#B5B0A6] line-clamp-1 mt-0.5">{cat.description}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-medium text-[#D4AF37] tabular-nums">
                  {count} منتجات
                </span>
                <Link
                  to={`/category/${cat.slug}`}
                  className="min-h-[36px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] inline-flex items-center gap-1 hover:border-[#D4AF37]"
                >
                  <span>معاينة</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">إدارة التصنيفات</h1>
        <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
          هيكل التصنيفات المعتمد للأحذية والحقائب النسائية في متجر بيكاسو.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {renderGroup('تصنيفات الأحذية (5)', shoes)}
        {renderGroup('تصنيفات الحقائب (5)', bags)}
      </div>
    </div>
  );
};
