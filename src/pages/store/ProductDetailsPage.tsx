import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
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
  Ruler,
  BellPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { calculateDiscountPercent, formatSYP } from '../../utils/currency';
import { SafeImage } from '../../components/common/SafeImage';
import { ProductColor } from '../../types';
import {
  getAvailableSizesForColor,
  getColorAvailableStock,
  isProductVariantAvailable,
} from '../../config/storeConfig';
import { SHOE_SIZES } from '../../data/categories';
import { getProductAdditionalCategories } from '../../utils/productCategories';

const SHOE_SIZE_CHART = [
  { size: '36', cm: '23.0 سم' },
  { size: '37', cm: '23.5 سم' },
  { size: '38', cm: '24.2 سم' },
  { size: '39', cm: '24.8 سم' },
  { size: '40', cm: '25.5 سم' },
  { size: '41', cm: '26.2 سم' },
];

export const ProductDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    products,
    categories,
    user,
    isSupabaseEnabled,
    addToCart,
    isFavorite,
    toggleFavorite,
    submitStockAlert,
    showToast,
  } = useStore();

  const product = products.find((p) => p.id === id);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectionError, setSelectionError] = useState<string>('');

  // Touch swipe state for mobile gallery
  const touchStartX = useRef<number | null>(null);

  // Stock alert ("نبهيني عند التوفر") state
  const [alertPhone, setAlertPhone] = useState(user?.phone || '');
  const [alertSize, setAlertSize] = useState('');
  const [alertSending, setAlertSending] = useState(false);
  const [alertSubmitted, setAlertSubmitted] = useState(false);

  useEffect(() => {
    setZoomScale(1);
    setSelectedColor(null);
    setSelectedSize('');
    setSelectionError('');
    setIsSizeGuideOpen(false);
    setAlertSubmitted(false);
    setAlertSize('');

    if (product) {
      const records = product.imageRecords || [];
      const primaryGeneral = records.find((img) => img.isPrimary && !img.colorId);
      const anyGeneral = records.find((img) => !img.colorId);
      const anyPrimary = records.find((img) => img.isPrimary);
      const targetUrl = primaryGeneral?.url || anyGeneral?.url || anyPrimary?.url;
      const matchedIdx = targetUrl ? product.images.findIndex((u) => u === targetUrl) : -1;
      setActiveImgIdx(matchedIdx >= 0 ? matchedIdx : 0);
    } else {
      setActiveImgIdx(0);
    }
  }, [id, product?.id]);

  useEffect(() => {
    if (user?.phone && !alertPhone) {
      setAlertPhone(user.phone);
    }
  }, [user, alertPhone]);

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

  const requiresSize =
    product.group === 'shoes' ||
    Boolean(product.sizes && product.sizes.length > 0) ||
    Boolean(product.variants?.some((v) => Boolean(v.sizeLabel)));

  const activeColor = selectedColor;
  const availableSizesForColor = getAvailableSizesForColor(product, activeColor?.id || null);

  const baselineSizes = Array.from(
    new Set([
      ...(product.sizes || []),
      ...(product.group === 'shoes' ? SHOE_SIZES : []),
    ])
  ).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));

  const missingSizesForColor =
    requiresSize && activeColor
      ? baselineSizes.filter((s) => !availableSizesForColor.includes(s))
      : [];

  const colorStock = activeColor
    ? getColorAvailableStock(product, activeColor.id)
    : product.stock;
  const displayedStock = activeColor
    ? selectedSize
      ? getColorAvailableStock(product, activeColor.id, selectedSize)
      : colorStock
    : selectedSize && product.sizeStock
      ? Math.max(0, product.sizeStock[selectedSize] ?? 0)
      : product.stock;

  const discount = calculateDiscountPercent(product.price, product.oldPrice);
  const fav = isFavorite(product.id);
  const inStock = product.stock > 0;
  const showStockAlertBox =
    !inStock || (activeColor ? colorStock <= 0 || missingSizesForColor.length > 0 : false);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || product.images.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        setActiveImgIdx((prev) => (prev + 1) % product.images.length);
      } else {
        setActiveImgIdx((prev) => (prev - 1 + product.images.length) % product.images.length);
      }
    }
    touchStartX.current = null;
  };

  const validateSelection = (): boolean => {
    if (!inStock) {
      setSelectionError('عذراً، هذا المنتج غير متوفر حالياً في المخزون — يمكنكِ تفعيل تنبيه التوفر بالأسفل.');
      showToast('هذا المنتج نفذت كميته حالياً', 'error');
      return false;
    }
    if (!activeColor) {
      setSelectionError('يرجى اختيار اللون المطلوب قبل المتابعة.');
      showToast('يرجى اختيار اللون أولاً', 'error');
      return false;
    }
    if (requiresSize && !selectedSize) {
      setSelectionError('يرجى اختيار النمرة المطلوبة قبل المتابعة.');
      showToast('يرجى اختيار النمرة أولاً', 'error');
      return false;
    }
    if (requiresSize && selectedSize && !isProductVariantAvailable(product, activeColor.id, selectedSize)) {
      setSelectionError('عذراً، هذا اللون والنمرة غير متوفرين حالياً ولا يمكن طلبهما أو حجزهما.');
      showToast('اللون والنمرة المحددان غير متوفرين', 'error');
      return false;
    }
    if (!requiresSize && !isProductVariantAvailable(product, activeColor.id)) {
      setSelectionError('عذراً، اللون المحدد غير متوفر حالياً ولا يمكن طلبه أو حجزه.');
      showToast('اللون المحدد غير متوفر حالياً', 'error');
      return false;
    }
    setSelectionError('');
    return true;
  };

  const handleOrderNow = () => {
    if (!validateSelection() || !activeColor) return;
    addToCart(product, activeColor, selectedSize || undefined, 1);
    if (!user) {
      showToast('يرجى تسجيل الدخول أو إنشاء حساب لإتمام الطلب — ستعود تلقائياً لإكمال طلبك', 'info');
      navigate(`/login?redirect=${encodeURIComponent('/checkout')}`);
      return;
    }
    navigate('/checkout');
  };

  const handleAddToCartOnly = () => {
    if (!validateSelection() || !activeColor) return;
    addToCart(product, activeColor, selectedSize || undefined, 1);
  };

  const handleReserveNow = () => {
    if (!validateSelection() || !activeColor) return;
    const params = new URLSearchParams({
      colorId: activeColor.id,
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

  const handleSubmitStockAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user && isSupabaseEnabled) {
      const currentPath = `${location.pathname}${location.search}`;
      showToast('يرجى تسجيل الدخول لتفعيل تنبيه التوفر — ستعودين تلقائياً لنفس المنتج', 'info');
      navigate(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }
    if (!alertPhone.replace(/\D/g, '') || alertPhone.replace(/\D/g, '').length < 8) {
      showToast('يرجى إدخال رقم هاتف صحيح للتنبيه عبر واتساب', 'error');
      return;
    }
    setAlertSending(true);
    try {
      const ok = await submitStockAlert({
        productId: product.id,
        colorId: activeColor?.id || null,
        sizeLabel: alertSize || (missingSizesForColor[0] ?? ''),
        contactPhone: alertPhone.trim(),
      });
      if (ok) {
        setAlertSubmitted(true);
      }
    } finally {
      setAlertSending(false);
    }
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
        {/* Right Column (RTL): Swipeable Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#121216] border border-white/[0.08]"
          >
            <SafeImage
              src={product.images[activeImgIdx] || product.images[0]}
              alt={product.name}
              loading="eager"
              onClick={() => {
                setZoomScale(1);
                setIsLightboxOpen(true);
              }}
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B5B0A6]">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <Link
                to={`/category/${product.categorySlug}`}
                className="hover:text-[#D4AF37] transition-colors"
              >
                {product.categoryName}
              </Link>
              {getProductAdditionalCategories(product, categories).map((extraCat) => (
                <React.Fragment key={extraCat.id}>
                  <span aria-hidden="true">·</span>
                  <Link
                    to={`/category/${extraCat.slug}`}
                    className="hover:text-[#D4AF37] transition-colors"
                  >
                    {extraCat.name}
                  </Link>
                </React.Fragment>
              ))}
            </div>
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
              onClick={() => {
                if (!user && isSupabaseEnabled) {
                  const currentPath = `${location.pathname}${location.search}`;
                  showToast('يرجى تسجيل الدخول لحفظ المنتج في المفضلة', 'info');
                  navigate(`/login?redirect=${encodeURIComponent(currentPath)}`);
                  return;
                }
                void toggleFavorite(product.id);
              }}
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

          {/* Availability Status scoped to active color & selected size */}
          <div className="flex items-center gap-2 text-sm">
            {displayedStock > 5 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 font-medium tabular-nums">
                  {activeColor
                    ? selectedSize
                      ? `متوفر ${displayedStock} قطعة من مقاس ${selectedSize} (${activeColor.name})`
                      : `متوفر للون ${activeColor.name} (${displayedStock} قطعة)`
                    : `متوفر (${displayedStock} قطعة) — اختاري اللون لعرض التفاصيل`}
                </span>
              </>
            ) : displayedStock > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-amber-300 font-medium tabular-nums">
                  {activeColor
                    ? `كمية محدودة — متبقي ${displayedStock} قطع للون ${activeColor.name}${
                        selectedSize ? ` (مقاس ${selectedSize})` : ''
                      }`
                    : `كمية محدودة — متبقي ${displayedStock} قطع (اختاري اللون للتفاصيل)`}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-red-400 font-medium">
                  {activeColor
                    ? `نفذت كمية اللون ${activeColor.name} حالياً`
                    : 'نفذت الكمية حالياً'}
                </span>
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
                {activeColor ? activeColor.name : 'اختاري لوناً'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.colors.map((color) => {
                const active = activeColor?.id === color.id;
                const thisColorStock = getColorAvailableStock(product, color.id);
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color);
                      setSelectionError('');
                      const nextColorSizes = getAvailableSizesForColor(product, color.id);
                      if (selectedSize && !nextColorSizes.includes(selectedSize)) {
                        setSelectedSize('');
                      }
                      const colorImageUrl =
                        product.imageRecords?.find((img) => img.colorId === color.id)?.url ||
                        color.imageUrl;
                      if (colorImageUrl) {
                        const matchedIdx = product.images.findIndex((u) => u === colorImageUrl);
                        if (matchedIdx >= 0) {
                          setActiveImgIdx(matchedIdx);
                        }
                      }
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center gap-2 text-xs font-medium transition-all ${
                      active
                        ? 'bg-[#19191F] border-[#D4AF37] text-[#FAF8F5]'
                        : 'bg-[#0E0E12] border-white/10 text-[#B5B0A6] hover:border-white/25'
                    } ${thisColorStock <= 0 ? 'opacity-60' : ''}`}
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

          {/* Per-Color Size Selector */}
          {requiresSize && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-[#FAF8F5]">
                    النمر المتاحة {activeColor ? `للون ${activeColor.name}` : ''}:
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF37] hover:underline"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>دليل المقاسات</span>
                  </button>
                </div>
                <span className="text-[#D4AF37] tabular-nums">
                  {selectedSize
                    ? `النمرة ${selectedSize}`
                    : availableSizesForColor.length > 0
                    ? 'اختاري النمرة'
                    : 'غير متوفر'}
                </span>
              </div>

              {availableSizesForColor.length > 0 ? (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {availableSizesForColor.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={`${activeColor?.id || 'default'}-${size}`}
                          type="button"
                          title={`النمرة ${size} للون ${activeColor?.name || ''}`}
                          onClick={() => {
                            setSelectedSize(size);
                            setSelectionError('');
                          }}
                          className={`min-h-[44px] rounded-xl border text-sm font-semibold tabular-nums transition-all ${
                            active
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                              : 'bg-[#0E0E12] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/50'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[#B5B0A6]">
                    {activeColor
                      ? `يتم عرض النمر المتوفرة حصراً للون المختار (${activeColor.name}) — القالب نظامي.`
                      : 'اختاري اللون أعلاه لتحديد النمرة المتوفرة له بدقة — القالب نظامي.'}
                  </p>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-[#0E0E12] border border-white/[0.08] text-xs text-amber-300">
                  {activeColor
                    ? `لا توجد نمر متوفرة حالياً للون ${activeColor.name} — يمكنكِ اختيار لون آخر من الأعلى أو تفعيل تنبيه التوفر بالأسفل.`
                    : 'لا توجد نمر متوفرة حالياً لهذا المنتج — يمكنكِ تفعيل تنبيه التوفر بالأسفل.'}
                </div>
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
                <span>احجز 24 ساعة مجاناً</span>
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

          {/* Notify Me When Restocked ("نبهيني عند التوفر") */}
          {showStockAlertBox && (
            <div className="pt-4 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#D4AF37]">
                <BellPlus className="w-4 h-4 shrink-0" />
                <span>
                  {!inStock
                    ? 'نفذت الكمية؟ نبهيني عبر واتساب فور التوفر'
                    : 'مقاسكِ غير متوفر؟ نبهيني عند إعادة التوفير'}
                </span>
              </div>

              {alertSubmitted ? (
                <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3">
                  تم تسجيل طلب التنبيه بنجاح — سنتواصل معكِ عبر واتساب فور توفر القطعة.
                </p>
              ) : (
                <form onSubmit={handleSubmitStockAlert} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="tel"
                      dir="ltr"
                      value={alertPhone}
                      onChange={(e) => setAlertPhone(e.target.value)}
                      placeholder="رقم واتساب (09XX XXX XXX)"
                      className="h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                    />
                    {requiresSize && missingSizesForColor.length > 0 && (
                      <select
                        value={alertSize}
                        onChange={(e) => setAlertSize(e.target.value)}
                        className="h-10 px-3 rounded-xl bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="">
                          {activeColor
                            ? `أي نمرة غير متوفرة (${activeColor.name})`
                            : 'أي نمرة غير متوفرة'}
                        </option>
                        {missingSizesForColor.map((sz) => (
                          <option key={sz} value={sz}>
                            نمرة {sz}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={alertSending}
                    className="w-full min-h-[40px] px-4 rounded-xl bg-[#19191F] border border-[#D4AF37]/35 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors disabled:opacity-60"
                  >
                    {alertSending ? 'جاري التسجيل...' : 'نبهيني عند التوفر'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Sticky Mobile Action Bar (<= 15% viewport height) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0E0E12]/95 backdrop-blur-md border-t border-white/[0.1] px-4 py-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={handleOrderNow}
          className="flex-1 min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>اطلب الآن · {formatSYP(product.price)}</span>
        </button>
        <button
          type="button"
          onClick={handleReserveNow}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/50 text-[#D4AF37] text-xs font-bold flex items-center justify-center gap-1 shrink-0"
        >
          <CalendarClock className="w-4 h-4" />
          <span>احجز 24س</span>
        </button>
      </div>

      {/* Fullscreen Zoom Lightbox Modal */}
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

      {/* Shoe Size Guide Modal */}
      {isSizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="دليل المقاسات النسائية"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#121216] border border-[#D4AF37]/30 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Ruler className="w-5 h-5" />
                <h2 className="text-base font-bold text-[#FAF8F5]">دليل المقاسات الأوروبية (36 – 41)</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsSizeGuideOpen(false)}
                aria-label="إغلاق دليل المقاسات"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#19191F] text-[#B5B0A6] flex items-center justify-center hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#B5B0A6] leading-relaxed">
              لقياس دقيق، قيسي طول القدم من الكعب حتى أطول إصبع بالمسطرة وقارنيه بالجدول:
            </p>

            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#D4AF37]">
                  <th className="py-2 font-semibold">المقاس الأوروبي</th>
                  <th className="py-2 font-semibold">طول القدم التقريبي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[#FAF8F5]">
                {SHOE_SIZE_CHART.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2.5 font-bold tabular-nums">{row.size}</td>
                    <td className="py-2.5 text-[#B5B0A6] tabular-nums">{row.cm}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="text-[11px] text-[#7C776E] bg-[#19191F] rounded-xl p-3">
              نصيحة بيكاسو: في القوالب ذات المقدمة المدببة، إذا كان مقاسكِ بين رقمين يُفضّل اختيار المقاس الأكبر لراحة مثالية.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
