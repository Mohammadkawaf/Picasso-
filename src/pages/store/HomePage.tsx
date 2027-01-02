import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ruler } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types';
import {
  getCombinedBestSellers,
  isOfferProduct,
  isProductSizeAvailable,
} from '../../config/storeConfig';
import { ProductCard } from '../../components/common/ProductCard';
import { SafeImage } from '../../components/common/SafeImage';
import { PWAInstallButton } from '../../components/common/PWAInstallButton';

const HERO_IMAGE = '/src/assets/images/hero_picasso_luxury_1795970663251.jpg';
const QUICK_SHOE_SIZES = ['36', '37', '38', '39', '40', '41'];

interface ProductSectionProps {
  title: string;
  subtitle: string;
  products: Product[];
  viewAllTo: string;
}

const ProductSection: React.FC<ProductSectionProps> = ({
  title,
  subtitle,
  products,
  viewAllTo,
}) => {
  if (products.length === 0) return null;

  return (
    <section className="py-10 sm:py-14 border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-medium text-[#D4AF37] mb-1">{subtitle}</p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#FAF8F5]">{title}</h2>
          </div>
          <Link
            to={viewAllTo}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs sm:text-sm font-medium text-[#D4AF37] hover:text-[#E5C76B] transition-colors whitespace-nowrap shrink-0"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {products.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
};

export const HomePage: React.FC = () => {
  const { products, categories, user, bestSellerSales } = useStore();
  const [activeCatGroup, setActiveCatGroup] = useState<'all' | 'shoes' | 'bags'>('all');
  const [selectedQuickSize, setSelectedQuickSize] = useState<string>(user?.preferredSize || '');

  const sizeFilteredProducts = useMemo(() => {
    if (!selectedQuickSize) return [];
    return products.filter(
      (p) => p.group === 'shoes' && p.sizes?.includes(selectedQuickSize) && isProductSizeAvailable(p, selectedQuickSize)
    );
  }, [products, selectedQuickSize]);

  const offerProducts = useMemo(
    () => products.filter((p) => isOfferProduct(p, categories)),
    [products, categories]
  );
  const newestProducts = useMemo(
    () => products.filter((p) => p.isNew && !isOfferProduct(p, categories)),
    [products, categories]
  );
  const bestSellers = useMemo(
    () => getCombinedBestSellers(products, bestSellerSales),
    [products, bestSellerSales]
  );
  const bagProducts = products.filter((p) => p.group === 'bags');
  const shoeProducts = products.filter((p) => p.group === 'shoes');

  const displayedCategories =
    activeCatGroup === 'all'
      ? categories
      : categories.filter((c) => c.group === activeCatGroup);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#0A0A0C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12">
          <div className="relative rounded-2xl overflow-hidden border border-[#D4AF37]/20 min-h-[420px] sm:min-h-[480px] lg:min-h-[540px] flex items-end lg:items-center">
            <SafeImage
              src={HERO_IMAGE}
              alt="تشكيلة بيكاسو للأحذية والحقائب النسائية الفاخرة"
              loading="eager"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/65 to-black/25 lg:bg-gradient-to-l lg:from-[#0A0A0C]/95 lg:via-[#0A0A0C]/65 lg:to-transparent" />

            <div className="relative z-10 w-full lg:max-w-xl p-6 sm:p-10 lg:p-14 space-y-5">
              <p className="text-xs sm:text-sm font-medium text-[#D4AF37] tracking-wide">
                دار بيكاسو · للأحذية والحقائب النسائية
              </p>

              <h1
                className="font-editorial text-3xl sm:text-5xl lg:text-6xl font-bold text-[#FAF8F5] leading-[1.2]"
                style={{ textWrap: 'balance' }}
              >
                أناقتك تبدأ من التفاصيل
              </h1>

              <p className="text-sm sm:text-base text-[#B5B0A6] leading-relaxed max-w-md">
                تشكيلة مختارة من الجلد الطبيعي والأحذية النسائية المصممة بعناية لتمنحكِ حضوراً استثنائياً في كل خطوة ومناسبة.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <span>تسوق الآن</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>

                <Link
                  to="/products?offers=true"
                  className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-[#121216]/85 border border-[#D4AF37]/35 text-[#FAF8F5] text-sm font-medium hover:border-[#D4AF37] transition-colors whitespace-nowrap"
                >
                  تصفحي العروض
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Non-intrusive PWA Install Banner */}
      <PWAInstallButton variant="banner" />

      {/* 2. Quick Size Bar (Filter shoes available in customer's size immediately) */}
      <section className="py-6 border-b border-white/[0.06] bg-[#0D0D10]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-[#FAF8F5]">تسوقي بمقاسكِ مباشرة</h2>
                <p className="text-[11px] text-[#B5B0A6]">
                  اختاري المقاس لعرض الأحذية المتوفرة فوراً في المستودع
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedQuickSize('')}
                className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-semibold transition-colors ${
                  selectedQuickSize === ''
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                    : 'bg-[#121216] border-white/10 text-[#B5B0A6] hover:text-[#FAF8F5]'
                }`}
              >
                عرض الكل
              </button>
              {QUICK_SHOE_SIZES.map((sz) => {
                const active = selectedQuickSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSelectedQuickSize(active ? '' : sz)}
                    className={`min-h-[38px] min-w-[42px] px-3 rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                        : 'bg-[#121216] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/45'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedQuickSize && (
            <div className="pt-2 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#D4AF37] font-semibold">
                  أحذية متوفرة بمقاس {selectedQuickSize} ({sizeFilteredProducts.length})
                </p>
                <Link
                  to={`/products?group=shoes&size=${encodeURIComponent(selectedQuickSize)}`}
                  className="text-xs text-[#B5B0A6] hover:text-[#D4AF37] inline-flex items-center gap-1"
                >
                  <span>عرض كل نتائج المقاس</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
              {sizeFilteredProducts.length === 0 ? (
                <p className="text-xs text-[#B5B0A6] py-4">
                  لا توجد أحذية متوفرة بمقاس {selectedQuickSize} حالياً — جربي مقاساً آخر أو تصفحي الحقائب.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                  {sizeFilteredProducts.slice(0, 4).map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. Categories Navigation Strip */}
      <section className="py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#FAF8F5]">تصنيفات بيكاسو</h2>
              <p className="text-xs sm:text-sm text-[#B5B0A6] mt-0.5">
                اختاري القسم المناسب لإطلالتكِ
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#121216] border border-white/[0.08] self-start">
              <button
                type="button"
                onClick={() => setActiveCatGroup('all')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeCatGroup === 'all'
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                    : 'text-[#B5B0A6] hover:text-[#FAF8F5]'
                }`}
              >
                الكل ({categories.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveCatGroup('shoes')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeCatGroup === 'shoes'
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                    : 'text-[#B5B0A6] hover:text-[#FAF8F5]'
                }`}
              >
                الأحذية
              </button>
              <button
                type="button"
                onClick={() => setActiveCatGroup('bags')}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeCatGroup === 'bags'
                    ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                    : 'text-[#B5B0A6] hover:text-[#FAF8F5]'
                }`}
              >
                الحقائب
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {displayedCategories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group flex flex-col justify-between p-4 min-h-[88px] rounded-xl bg-[#121216] border border-white/[0.07] hover:border-[#D4AF37]/45 transition-colors"
              >
                <span className="text-[11px] text-[#B5B0A6]">{cat.groupLabel}</span>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <span className="text-sm font-semibold text-[#FAF8F5] group-hover:text-[#D4AF37] transition-colors truncate">
                    {cat.name}
                  </span>
                  <ArrowLeft className="w-4 h-4 text-[#D4AF37] opacity-75 group-hover:-translate-x-0.5 transition-transform shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. أحدث المنتجات */}
      <ProductSection
        title="أحدث المنتجات"
        subtitle="وصل حديثاً"
        products={newestProducts}
        viewAllTo="/products?sort=newest"
      />

      {/* 5. الأكثر مبيعاً */}
      <ProductSection
        title="الأكثر مبيعاً"
        subtitle="اختيارات عميلاتنا"
        products={bestSellers}
        viewAllTo="/products?sort=bestseller"
      />

      {/* 6. الحقائب النسائية */}
      <ProductSection
        title="الحقائب النسائية"
        subtitle="تصاميم جلدية فاخرة"
        products={bagProducts}
        viewAllTo="/products?group=bags"
      />

      {/* 7. الأحذية النسائية */}
      <ProductSection
        title="الأحذية النسائية"
        subtitle="إطلالة واثقة ومريحة"
        products={shoeProducts}
        viewAllTo="/products?group=shoes"
      />

      {/* 8. العروض والخصومات */}
      <ProductSection
        title="العروض والخصومات"
        subtitle="تخفيضات مختارة"
        products={offerProducts}
        viewAllTo="/products?offers=true"
      />
    </div>
  );
};
