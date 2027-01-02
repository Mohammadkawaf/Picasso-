import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../../components/common/ProductCard';
import { CategoryGroup } from '../../types';
import { isOfferProduct, isProductSizeAvailable } from '../../config/storeConfig';
import { POPULAR_SEARCH_CHIPS, searchProductsSmart } from '../../utils/smartSearch';
import { productBelongsToCategory, productBelongsToGroup } from '../../utils/productCategories';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, bestSellerSales } = useStore();

  const initialGroup = (searchParams.get('group') as CategoryGroup | null) || 'all';
  const offersOnly = searchParams.get('offers') === 'true';
  const queryParam = searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'featured';

  const [localSearch, setLocalSearch] = useState(queryParam);
  const [sortBy, setSortBy] = useState(initialSort);
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('');
  const [selectedColorFilter, setSelectedColorFilter] = useState<string>('');

  // Keep local search input synced when navigating to /products?q=... from Navbar
  useEffect(() => {
    setLocalSearch(queryParam);
  }, [queryParam]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === slug),
    [categories, slug]
  );

  // Scoped base products (before size/color/search filter) to derive filter facets
  const scopedProducts = useMemo(() => {
    let list = [...products];
    if (activeCategory) {
      list = list.filter((p) => productBelongsToCategory(p, activeCategory));
    } else if (initialGroup === 'shoes' || initialGroup === 'bags') {
      list = list.filter((p) => productBelongsToGroup(p, initialGroup, categories));
    }
    if (offersOnly) {
      list = list.filter((p) => isOfferProduct(p, categories));
    }
    return list;
  }, [products, categories, activeCategory, initialGroup, offersOnly]);

  const availableSizesFacet = useMemo(() => {
    const sizeSet = new Set<string>();
    for (const p of scopedProducts) {
      for (const s of p.sizes || []) {
        if (isProductSizeAvailable(p, s)) {
          sizeSet.add(s);
        }
      }
    }
    return Array.from(sizeSet).sort((a, b) => Number(a) - Number(b));
  }, [scopedProducts]);

  const availableColorsFacet = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of scopedProducts) {
      for (const c of p.colors) {
        if (!map.has(c.name)) {
          map.set(c.name, c.hex);
        }
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [scopedProducts]);

  const activeQuery = (localSearch || queryParam).trim();

  const { filteredProducts, isPartialMatchFallback } = useMemo(() => {
    let baseList = [...scopedProducts];

    if (selectedSizeFilter) {
      baseList = baseList.filter(
        (p) =>
          p.sizes?.includes(selectedSizeFilter) &&
          isProductSizeAvailable(p, selectedSizeFilter)
      );
    }

    if (selectedColorFilter) {
      baseList = baseList.filter((p) =>
        p.colors.some((c) => c.name === selectedColorFilter)
      );
    }

    let list = baseList;
    let partialFallback = false;

    if (activeQuery) {
      const smartResults = searchProductsSmart(baseList, activeQuery, categories);
      list = smartResults.map((r) => r.product);
      partialFallback =
        smartResults.length > 0 && smartResults.every((r) => !r.isExactAllMatch);
    }

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    } else if (sortBy === 'bestseller') {
      list = [...list].sort((a, b) => {
        const manualDiff = (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
        if (manualDiff !== 0) return manualDiff;
        return (bestSellerSales[b.id] ?? 0) - (bestSellerSales[a.id] ?? 0);
      });
    }

    return { filteredProducts: list, isPartialMatchFallback: partialFallback };
  }, [scopedProducts, categories, activeQuery, selectedSizeFilter, selectedColorFilter, sortBy, bestSellerSales]);

  const hasActiveFilters = Boolean(
    localSearch.trim() || selectedSizeFilter || selectedColorFilter
  );

  const resetAllFilters = () => {
    setLocalSearch('');
    setSelectedSizeFilter('');
    setSelectedColorFilter('');
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    setSearchParams(next, { replace: true });
  };

  const pageTitle = activeCategory
    ? activeCategory.name
    : offersOnly
    ? 'العروض والخصومات'
    : initialGroup === 'shoes'
    ? 'الأحذية النسائية'
    : initialGroup === 'bags'
    ? 'الحقائب النسائية'
    : 'جميع المنتجات';

  const pageDescription = activeCategory
    ? activeCategory.description
    : 'استعرضي تشكيلة بيكاسو الكاملة من الأحذية والحقائب النسائية المصممة بعناية.';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Breadcrumb & Header */}
      <div className="mb-8 space-y-2">
        <div className="flex items-center gap-2 text-xs text-[#B5B0A6]">
          <Link to="/" className="hover:text-[#D4AF37]">
            الرئيسية
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#D4AF37]">{pageTitle}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#FAF8F5]">{pageTitle}</h1>
        <p className="text-sm text-[#B5B0A6] max-w-2xl">{pageDescription}</p>
      </div>

      {/* Category Pills Bar (Horizontal Scroll on Mobile) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5 border-b border-white/[0.08]">
        <Link
          to="/products"
          className={`min-h-[40px] px-4 rounded-lg text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0 transition-colors ${
            !slug && initialGroup === 'all' && !offersOnly
              ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
              : 'bg-[#121216] text-[#B5B0A6] border border-white/[0.08] hover:text-white'
          }`}
        >
          الكل
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/category/${cat.slug}`}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0 transition-colors ${
              slug === cat.slug
                ? 'bg-[#D4AF37] text-[#0A0A0C] font-bold'
                : 'bg-[#121216] text-[#B5B0A6] border border-white/[0.08] hover:text-white'
            }`}
          >
            {cat.name}
          </Link>
        ))}
      </div>

      {/* Search + Size & Color Filters + Sort Toolbar */}
      <div className="space-y-4 mb-8">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => {
                setLocalSearch(e.target.value);
                const next = new URLSearchParams(searchParams);
                if (e.target.value.trim()) next.set('q', e.target.value.trim());
                else next.delete('q');
                setSearchParams(next, { replace: true });
              }}
              placeholder="ابحثي بالاسم، اللون، المقاس، الخامة (مثل: كعب أسود 38)..."
              className="w-full h-11 pr-10 pl-4 rounded-xl bg-[#121216] border border-white/10 text-sm text-[#FAF8F5] placeholder-[#7C776E] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="text-xs text-[#B5B0A6] tabular-nums">
              {filteredProducts.length} منتج
            </span>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#D4AF37]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="ترتيب المنتجات"
                className="h-11 px-3 rounded-xl bg-[#121216] border border-white/10 text-xs sm:text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="featured">المميزة</option>
                <option value="newest">الأحدث</option>
                <option value="bestseller">الأكثر مبيعاً</option>
                <option value="price-asc">السعر: من الأقل للأعلى</option>
                <option value="price-desc">السعر: من الأعلى للأقل</option>
              </select>
            </div>
          </div>
        </div>

        {(availableSizesFacet.length > 0 || availableColorsFacet.length > 0) && (
          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-2xl bg-[#121216] border border-white/[0.06]">
            {availableSizesFacet.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#B5B0A6] ml-1">المقاس المتوفر:</span>
                {availableSizesFacet.map((size) => {
                  const active = selectedSizeFilter === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSizeFilter(active ? '' : size)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                        active
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                          : 'bg-[#19191F] border-white/10 text-[#FAF8F5] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            )}

            {availableColorsFacet.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#B5B0A6] ml-1">اللون:</span>
                {availableColorsFacet.map((col) => {
                  const active = selectedColorFilter === col.name;
                  return (
                    <button
                      key={col.name}
                      type="button"
                      onClick={() => setSelectedColorFilter(active ? '' : col.name)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs border inline-flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#FAF8F5] font-semibold'
                          : 'bg-[#19191F] border-white/10 text-[#B5B0A6] hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span>{col.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[34px] px-3 rounded-lg bg-white/[0.05] text-xs text-[#D4AF37] inline-flex items-center gap-1.5 hover:bg-white/[0.1] mr-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إلغاء الفلاتر</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Smart Search Context Banner */}
      {activeQuery && filteredProducts.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B5B0A6]">
          <p>
            نتائج البحث الذكي عن{' '}
            <span className="text-[#FAF8F5] font-semibold">«{activeQuery}»</span>
            {isPartialMatchFallback && (
              <span className="text-[#D4AF37] mr-2">
                — لم يتطابق منتج واحد مع كل الكلمات، نعرض أقرب النتائج المتوفرة
              </span>
            )}
          </p>
        </div>
      )}

      {/* Results Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#121216] border border-white/[0.06] px-6 space-y-5">
          <div className="space-y-2">
            <p className="text-base font-semibold text-[#FAF8F5]">
              لم يتم العثور على منتجات مطابقة
              {activeQuery ? ` لـ «${activeQuery}»` : ''}
            </p>
            <p className="text-sm text-[#B5B0A6]">
              جربي كلمات أبسط مثل اللون أو النوع أو المقاس، أو اختاري من المقترحات التالية:
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {POPULAR_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setLocalSearch(chip);
                  const next = new URLSearchParams(searchParams);
                  next.set('q', chip);
                  setSearchParams(next, { replace: true });
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#D4AF37] hover:border-[#D4AF37]/60 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
          <div>
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
            >
              إعادة ضبط الفلاتر
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
