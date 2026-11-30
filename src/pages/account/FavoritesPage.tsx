import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../../components/common/ProductCard';

export const FavoritesPage: React.FC = () => {
  const { products, favorites } = useStore();
  const favProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#FAF8F5]">المفضلة</h1>
          <p className="text-xs sm:text-sm text-[#B5B0A6] mt-1">
            القطع التي اخترتِها للرجوع إليها لاحقاً
          </p>
        </div>
        <span className="text-xs text-[#D4AF37] font-semibold tabular-nums">
          {favProducts.length} عناصر
        </span>
      </div>

      {favProducts.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#121216] border border-white/[0.08] space-y-4">
          <Heart className="w-12 h-12 text-[#7C776E] mx-auto stroke-[1.25]" />
          <p className="text-base font-semibold text-[#FAF8F5]">قائمة المفضلة فارغة</p>
          <p className="text-sm text-[#B5B0A6]">
            اضغطي على أيقونة القلب في أي منتج لحفظه هنا.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
          >
            استكشفي المجموعة
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {favProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
