import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Heart,
  Maximize2,
  X,
  ShoppingBag,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { calculateDiscountPercent, formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { ProductColor } from '../../types';
import { isProductSizeAvailable, isProductVariantAvailable } from '../../config/storeConfig';

export const ProductDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, user, addToCart, isFavorite, toggleFavorite, showToast } = useStore();

  const product = products.find((p) => p.id === id);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectionError, setSelectionError] = useState<string>('');

  useEffect(() => {
    setActiveImgIdx(0);
    setZoomScale(1);
    setSelectedColor(null);
    setSelectedSize('');
    setSelectionError('');
  }, [id]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#FAF8F5] mb-3">المنتج غير موجود</h1>
        <p className="text-sm text-[#B5B0A6] mb-6">
          يبدو أن المنتج المطلوب غير متاح حالياً أو تم نقله.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
        >
          العودة إلى المتجر
        </Link>
      </div>
    );
  }

  const requiresSize = Boolean(product.sizes && product.sizes.length > 0);
  const discount = calculateDiscountPercent(product.price, product.oldPrice);
  const fav = isFavorite(product.id);
  const inStock = product.stock > 0;

  const validateSelection = (): boolean => {
    if (!inStock) {
      setSelectionError('عذراً، هذا المنتج غير متوفر حالياً في المخزون ولا يمكن طلبه أو حجزه.');
      showToast('هذا المنتج نفذت كميته حالياً', 'error');
      return false;
    }
    if (!selectedColor) {
      setSelectionError('يرجى اختيار اللون المطلوب قبل المتابعة.');
      showToast('يرجى اختيار اللون أولاً', 'error');
      return false;
    }
    if (requiresSize && !selectedSize) {
      setSelectionError('يرجى اختيار المقاس المطلوب قبل المتابعة.');
      showToast('يرجى اختيار المقاس أولاً', 'error');
      return false;
    }
    if (requiresSize && selectedSize && !isProductVariantAvailable(product, selectedColor.id, selectedSize)) {
      setSelectionError('عذراً، هذا اللون والمقاس غير متوفر حالياً ولا يمكن طلبه أو حجزه.');
      showToast('اللون والمقاس المحددان غير متوفرين', 'error');
      return false;
    }
    if (!requiresSize && !isProductVariantAvailable(product, selectedColor.id)) {
      setSelectionError('عذراً، اللون المحدد غير متوفر حالياً ولا يمكن طلبه أو حجزه.');
      showToast('اللون المحدد غير متوفر حالياً', 'error');
      return false;
    }
    setSelectionError('');
    return true;
  };

  const handleOrderNow = () => {
    if (!validateSelection() || !selectedColor) return;
    addToCart(product, selectedColor, selectedSize || undefined, 1);
    if (!user) {
      showToast('يرجى تسجيل الدخول أو إنشاء حساب لإتمام الطلب — ستعود تلقائياً لإكمال طلبك', 'info');
      navigate(`/login?redirect=${encodeURIComponent('/checkout')}`);
      return;
    }
    navigate('/checkout');
  };

  const handleAddToCartOnly = () => {
    if (!validateSelection() || !selectedColor) return;
    addToCart(product, selectedColor, selectedSize || undefined, 1);
  };

  const handleReserveNow = () => {
    if (!validateSelection() || !selectedColor) return;
    const params = new URLSearchParams({
      colorId: selectedColor.id,
      ...(selectedSize ? { size: selectedSize } : {}),
    });
    const reservePath = `/reserve/${product.id}?${params.toString()}`;
    if (!user) {
      showToast('يرجى تسجيل الدخول أو إنشاء حساب لتثبيت الحجز — ستعود تلقائياً لنفس المنتج', 'info');
      navigate(`/login?redirect=${encodeURIComponent(reservePath)}`);
      return;
    }
    navigate(reservePath);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-14">
      {/* Breadcrumb */}
      <nav aria-label="مسار الصفحة" className="flex items-center gap-2 text-xs text-[#B5B0A6] mb-6 overflow-x-auto no-scrollbar whitespace-nowrap">
        <Link to="/" className="hover:text-[#D4AF37]">
          الرئيسية
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/category/${product.categorySlug}`} className="hover:text-[#D4AF37]">
          {product.categoryName}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#D4AF37] truncate">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Right Column (RTL): Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#121216] border border-white/[0.08]">
            <SafeImage
              src={product.images[activeImgIdx] || product.images[0]}
              alt={product.name}
              loading="eager"
              className="w-full h-full object-cover cursor-zoom-in"
            />

            <button
              type="button"
              onClick={() => {
                setZoomScale(1);
                setIsLightboxOpen(true);
              }}
              aria-label="تكبير الصورة وعرضها بملء الشاشة"
              className="absolute bottom-3 left-3 min-h-[44px] px-3.5 rounded-xl bg-[#0A0A0C]/80 backdrop-blur-md border border-white/15 text-xs font-medium text-[#FAF8F5] flex items-center gap-2 hover:border-[#D4AF37] transition-colors"
            >
              <Maximize2 className="w-4 h-4 text-[#D4AF37]" />
              <span>تكبير الصورة</span>
            </button>

            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImgIdx((prev) => (prev + 1) % product.images.length)
                  }
                  aria-label="الصورة التالية"
                  className="absolute top-1/2 left-3 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#0A0A0C]/75 border border-white/10 flex items-center justify-center text-[#FAF8F5] hover:border-[#D4AF37]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImgIdx(
                      (prev) => (prev - 1 + product.images.length) % product.images.length
                    )
                  }
                  aria-label="الصورة السابقة"
                  className="absolute top-1/2 right-3 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#0A0A0C]/75 border border-white/10 flex items-center justify-center text-[#FAF8F5] hover:border-[#D4AF37]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails */}
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  className={`w-24 aspect-[4/3] rounded-xl overflow-hidden border transition-all shrink-0 ${
                    activeImgIdx === idx
                      ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                      : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Left Column (RTL): Purchase & Variant Module */}
        <div className="lg:col-span-5 bg-[#121216] border border-white/[0.08] rounded-2xl p-5 sm:p-7 space-y-6">
          {/* Category & SKU */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#B5B0A6]">
            <span>{product.categoryName}</span>
            <span className="tabular-nums text-[#7C776E]" dir="ltr">
              {product.sku}
            </span>
          </div>

          {/* Title & Favorite */}
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-[#FAF8F5] leading-snug">
              {product.name}
            </h1>
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#19191F] border border-white/10 flex items-center justify-center hover:border-[#D4AF37] shrink-0"
            >
              <Heart
                className={`w-5 h-5 ${
                  fav ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#FAF8F5]'
                }`}
              />
            </button>
          </div>

          {/* Price & Discount */}
          <div className="flex flex-wrap items-baseline gap-3 pb-5 border-b border-white/[0.08]">
            <span className="text-2xl font-bold text-[#D4AF37] tabular-nums">
              {formatSYP(product.price)}
            </span>
            {product.oldPrice && product.oldPrice > product.price && (
              <>
                <span className="text-sm text-[#7C776E] line-through tabular-nums">
                  {formatSYP(product.oldPrice)}
                </span>
                <span className="text-xs font-semibold text-[#E5C76B]">
                  خصم {discount}%
                </span>
              </>
            )}
          </div>

          {/* Availability Status (Color + Explicit Text & Icon) */}
          <div className="flex items-center gap-2 text-sm">
            {product.stock > 5 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 font-medium">
                  متوفر في المستودع ({product.stock} قطعة)
                </span>
              </>
            ) : product.stock > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-amber-300 font-medium">
                  كمية محدودة — متبقي {product.stock} قطع فقط
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-red-400 font-medium">نفذت الكمية حالياً</span>
              </>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <h2 className="text-xs font-semibold text-[#D4AF37]">وصف المنتج</h2>
            <p className="text-sm text-[#B5B0A6] leading-relaxed">{product.description}</p>
            {product.material && (
              <p className="text-xs text-[#7C776E] pt-1">الخامة: {product.material}</p>
            )}
          </div>

          {/* Color Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#FAF8F5]">الألوان المتاحة:</span>
              <span className="text-[#D4AF37]">
                {selectedColor ? selectedColor.name : 'اختاري لوناً'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((color) => {
                const active = selectedColor?.id === color.id;
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color);
                      setSelectionError('');
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center gap-2 text-xs font-medium transition-all ${
                      active
                        ? 'bg-[#19191F] border-[#D4AF37] text-[#FAF8F5]'
                        : 'bg-[#0E0E12] border-white/10 text-[#B5B0A6] hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector (Numeric for shoes; omitted for bags unless explicitly configured) */}
          {requiresSize && product.sizes && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#FAF8F5]">المقاسات المتاحة:</span>
                <span className="text-[#D4AF37]">
                  {selectedSize ? `المقاس ${selectedSize}` : 'اختاري المقاس'}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  const available = isProductSizeAvailable(product, size);
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!available}
                      title={available ? `المقاس ${size}` : `المقاس ${size} غير متوفر`}
                      onClick={() => {
                        if (!available) return;
                        setSelectedSize(size);
                        setSelectionError('');
                      }}
                      className={`min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums transition-all ${
                        !available
                          ? 'bg-[#0B0B0E] border-white/[0.05] text-[#7C776E] opacity-45 line-through cursor-not-allowed'
                          : active
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                          : 'bg-[#0E0E12] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {product.sizes.some((s) => !isProductSizeAvailable(product, s)) && (
                <p className="text-[11px] text-[#7C776E]">
                  المقاسات المشطوبة غير متوفرة حالياً ولا يمكن طلبها أو حجزها.
                </p>
              )}
            </div>
          )}

          {/* Selection Validation Alert */}
          {selectionError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{selectionError}</span>
            </div>
          )}

          {/* Primary CTAs */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleOrderNow}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#E5C76B] active:scale-[0.99] transition-all"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>اطلب الآن</span>
              </button>

              <button
                type="button"
                onClick={handleReserveNow}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-[#19191F] border border-[#D4AF37] text-[#D4AF37] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#D4AF37]/10 active:scale-[0.99] transition-all"
              >
                <CalendarClock className="w-4 h-4" />
                <span>احجز الآن</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCartOnly}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-transparent border border-white/10 text-xs font-medium text-[#B5B0A6] hover:text-[#FAF8F5] hover:border-white/25 transition-colors"
            >
              إضافة إلى السلة ومتابعة التسوق
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Zoom Lightbox Modal (WebView Friendly) */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض الصورة بملء الشاشة"
          className="fixed inset-0 z-50 bg-black/95 flex flex-col"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-medium text-[#FAF8F5] truncate">
              {product.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomScale((s) => (s >= 2.2 ? 1 : Number((s + 0.6).toFixed(1))))}
                className="min-h-[44px] px-4 rounded-lg bg-[#19191F] text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/30"
              >
                {zoomScale > 1 ? 'إعادة الضبط (1x)' : 'تكبير (1.6x)'}
              </button>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="إغلاق العرض المكبر"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#19191F] text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            <img
              src={product.images[activeImgIdx] || product.images[0]}
              alt={product.name}
              onClick={() => setZoomScale((s) => (s > 1 ? 1 : 1.8))}
              style={{ transform: `scale(${zoomScale})` }}
              className="max-h-[80vh] max-w-full object-contain transition-transform duration-200 cursor-zoom-in rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
};
