import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ArrowLeft } from 'lucide-react';
import { Product } from '../../types';
import { calculateDiscountPercent, formatSYP } from '../../utils/currency';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { isFavorite, toggleFavorite } = useStore();
  const fav = isFavorite(product.id);
  const discount = calculateDiscountPercent(product.price, product.oldPrice);

  return (
    <article className="group flex flex-col bg-[#121216] border border-white/[0.07] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/30">
      {/* Image Container - uniform 4:3 aspect ratio */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#18181D]">
        <Link
          to={`/product/${product.id}`}
          className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          aria-label={`عرض تفاصيل ${product.name}`}
        >
          <SafeImage
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Favorite Toggle Button - >=44px touch target for Android WebView */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            toggleFavorite(product.id);
          }}
          aria-label={fav ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
          aria-pressed={fav}
          className="absolute top-2.5 left-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#0A0A0C]/75 backdrop-blur-sm border border-white/10 text-[#FAF8F5] transition-colors hover:border-[#D4AF37] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              fav ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#FAF8F5]'
            }`}
          />
        </button>

        {/* Subtle single discount or availability text overlay without pill spam */}
        {discount > 0 && (
          <div className="absolute bottom-0 right-0 left-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 py-2 flex items-center justify-between pointer-events-none">
            <span className="text-xs font-medium text-[#E5C76B] tabular-nums">
              وفر {discount}%
            </span>
          </div>
        )}
      </div>

      {/* Product Details Body */}
      <div className="flex flex-col flex-1 p-4">
        {/* Unboxed clean metadata line */}
        <div className="flex items-center gap-2 text-xs text-[#B5B0A6] mb-1.5 truncate">
          <span className="truncate">{product.categoryName}</span>
          {product.stock <= 5 && product.stock > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#E5C76B] shrink-0">كمية محدودة</span>
            </>
          )}
          {product.stock === 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-400 shrink-0">نفذت الكمية</span>
            </>
          )}
        </div>

        <Link
          to={`/product/${product.id}`}
          className="text-base font-semibold text-[#FAF8F5] leading-snug line-clamp-2 hover:text-[#E5C76B] transition-colors mb-3 min-h-[2.75rem]"
        >
          {product.name}
        </Link>

        {/* Color swatches preview (purely visual minimal dots) */}
        <div className="flex items-center gap-1.5 mb-3" aria-label="الألوان المتاحة">
          {product.colors.slice(0, 4).map((color) => (
            <span
              key={color.id}
              title={color.name}
              className="w-3.5 h-3.5 rounded-full border border-white/20"
              style={{ backgroundColor: color.hex }}
            />
          ))}
        </div>

        {/* Pricing & Action Footer aligned at bottom */}
        <div className="mt-auto pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="text-[15px] font-bold text-[#D4AF37] tabular-nums truncate">
              {formatSYP(product.price)}
            </span>
            {product.oldPrice && product.oldPrice > product.price ? (
              <span className="text-xs text-[#7C776E] line-through tabular-nums truncate">
                {formatSYP(product.oldPrice)}
              </span>
            ) : (
              <span className="text-xs text-transparent select-none" aria-hidden="true">
                0
              </span>
            )}
          </div>

          <Link
            to={`/product/${product.id}`}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-[#19191F] border border-[#D4AF37]/30 text-xs font-medium text-[#FAF8F5] hover:bg-[#D4AF37] hover:text-[#0A0A0C] hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
          >
            <span>عرض التفاصيل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
