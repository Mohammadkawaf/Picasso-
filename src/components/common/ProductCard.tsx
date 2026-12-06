import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ArrowLeft, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { Product } from '../../types';
import { calculateDiscountPercent, formatSYP } from '../../utils/currency';
import { isProductSizeAvailable } from '../../config/storeConfig';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { user, canAccessAdmin, isFavorite, toggleFavorite } = useStore();
  const fav = isFavorite(product.id);
  const discount = calculateDiscountPercent(product.price, product.oldPrice);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);

  const images = product.images.length > 0 ? product.images : [''];
  const currentImg = images[activeImgIdx] || images[0];

  const preferredSize = user?.preferredSize;
  const preferredSizeAvailable =
    preferredSize &&
    product.sizes?.includes(preferredSize) &&
    isProductSizeAvailable(product, preferredSize);

  const handleSelectColor = (colorId: string) => {
    setSelectedColorId(colorId);
    const colorObj = product.colors.find((c) => c.id === colorId);
    const targetUrl =
      colorObj?.imageUrl || product.imageRecords?.find((r) => r.colorId === colorId)?.url;
    if (targetUrl) {
      const idx = images.findIndex((u) => u === targetUrl);
      if (idx >= 0) {
        setActiveImgIdx(idx);
      }
    }
  };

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
            src={currentImg}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Edit Post Button - strictly visible to Manager & Supervisors */}
        {canAccessAdmin && (
          <Link
            to={`/admin/products?edit=${encodeURIComponent(product.id)}`}
            onClick={(e) => e.stopPropagation()}
            aria-label={`تعديل منشور ${product.name}`}
            title="تعديل المنشور"
            className="absolute top-2.5 right-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#0A0A0C]/85 backdrop-blur-sm border border-[#D4AF37]/45 text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0A0A0C] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Pencil className="w-4 h-4" />
          </Link>
        )}

        {/* Favorite Toggle Button - >=40px touch target */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            toggleFavorite(product.id);
          }}
          aria-label={fav ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
          aria-pressed={fav}
          className="absolute top-2.5 left-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-[#0A0A0C]/75 backdrop-blur-sm border border-white/10 text-[#FAF8F5] transition-colors hover:border-[#D4AF37] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              fav ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#FAF8F5]'
            }`}
          />
        </button>

        {/* Quick gallery cycling on card */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setActiveImgIdx((prev) => (prev + 1) % images.length);
              }}
              aria-label="الصورة التالية"
              className="absolute top-1/2 left-2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0A0A0C]/70 border border-white/10 flex items-center justify-center text-[#FAF8F5] opacity-85 md:opacity-0 md:group-hover:opacity-100 transition-opacity hover:border-[#D4AF37]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setActiveImgIdx((prev) => (prev - 1 + images.length) % images.length);
              }}
              aria-label="الصورة السابقة"
              className="absolute top-1/2 right-2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0A0A0C]/70 border border-white/10 flex items-center justify-center text-[#FAF8F5] opacity-85 md:opacity-0 md:group-hover:opacity-100 transition-opacity hover:border-[#D4AF37]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 pointer-events-none">
              {images.slice(0, 5).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1 rounded-full transition-all ${
                    activeImgIdx === idx ? 'w-3.5 bg-[#D4AF37]' : 'w-1.5 bg-white/40'
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {/* Discount text overlay without pill spam */}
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
        {/* Unboxed clean metadata line separated by middle dot */}
        <div className="flex items-center gap-1.5 text-xs text-[#B5B0A6] mb-1.5 truncate">
          <span className="truncate">{product.categoryName}</span>
          {preferredSizeAvailable ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300 shrink-0 tabular-nums">
                متوفر بمقاسكِ {preferredSize}
              </span>
            </>
          ) : product.stock === 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-400 shrink-0">نفذت الكمية</span>
            </>
          ) : product.stock <= 5 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#E5C76B] shrink-0">كمية محدودة</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#9C978E] shrink-0">حجز مجاني 24س</span>
            </>
          )}
        </div>

        <Link
          to={`/product/${product.id}`}
          className="text-base font-semibold text-[#FAF8F5] leading-snug line-clamp-2 hover:text-[#E5C76B] transition-colors mb-3 min-h-[2.75rem]"
        >
          {product.name}
        </Link>

        {/* Interactive color swatches that switch card image live */}
        <div className="flex items-center gap-2 mb-3" aria-label="الألوان المتاحة">
          {product.colors.slice(0, 5).map((color) => {
            const active = selectedColorId === color.id;
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                aria-label={`معاينة لون ${color.name}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectColor(color.id);
                }}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  active
                    ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/40 scale-110'
                    : 'border-white/25 hover:scale-110'
                }`}
                style={{ backgroundColor: color.hex }}
              />
            );
          })}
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
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#19191F] border border-[#D4AF37]/30 text-xs font-medium text-[#FAF8F5] hover:bg-[#D4AF37] hover:text-[#0A0A0C] hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
          >
            <span>عرض التفاصيل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
