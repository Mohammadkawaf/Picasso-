import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, User, Heart, ShoppingBag, Menu, X, ChevronDown, ArrowLeft } from 'lucide-react';
import { PicassoLogo } from '../common/PicassoLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { NotificationCenter } from '../common/NotificationCenter';
import { SafeImage } from '../common/SafeImage';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { POPULAR_SEARCH_CHIPS, searchProductsSmart } from '../../utils/smartSearch';

export const Navbar: React.FC = () => {
  const {
    products,
    cart,
    favorites,
    categories,
    user,
    canAccessAdmin,
    setIsCartOpen,
    customerNotifications,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead,
    deleteCustomerNotification,
    clearReadCustomerNotifications,
    requestBrowserNotifications,
  } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const navigate = useNavigate();

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const shoeCategories = categories.filter((c) => c.group === 'shoes');
  const bagCategories = categories.filter((c) => c.group === 'bags');

  const trimmedSearch = searchQuery.trim();
  const liveResults = useMemo(() => {
    if (!searchOpen || !trimmedSearch) return [];
    return searchProductsSmart(products, trimmedSearch, categories);
  }, [products, categories, searchOpen, trimmedSearch]);

  const topLiveResults = useMemo(() => liveResults.slice(0, 6), [liveResults]);
  const hasPartialFallbackOnly =
    liveResults.length > 0 && liveResults.every((r) => !r.isExactAllMatch);

  useEffect(() => {
    if (!searchOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [searchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    if (q) {
      navigate(`/products?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/products');
    }
  };

  const handleChipClick = (chip: string) => {
    setSearchQuery(chip);
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#0A0A0C]/92 backdrop-blur-md border-b border-white/[0.08] overflow-x-clip">
        <div className="max-w-7xl mx-auto h-full px-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-4">
          {/* Mobile Menu Trigger + Brand Wordmark */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح قائمة التصنيفات"
              className="md:hidden h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              aria-label="الصفحة الرئيسية لمتجر بيكاسو"
              className="flex items-center py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] rounded"
            >
              <PicassoLogo size="md" />
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B5B0A6]"
            aria-label="التنقل الرئيسي"
          >
            <Link
              to="/"
              className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
            >
              الرئيسية
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setCatMenuOpen(true)}
              onMouseLeave={() => setCatMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatMenuOpen((prev) => !prev)}
                aria-expanded={catMenuOpen}
                className="inline-flex items-center gap-1 hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0 py-2"
              >
                <span>التصنيفات</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {catMenuOpen && (
                <div className="absolute right-0 top-full pt-1 w-[460px] z-50">
                  <div className="bg-[#121216] border border-[#D4AF37]/25 rounded-xl shadow-2xl p-5 grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs font-semibold text-[#D4AF37] mb-3 border-b border-white/[0.08] pb-2">
                        الأحذية النسائية
                      </p>
                      <ul className="space-y-1.5">
                        {shoeCategories.map((cat) => (
                          <li key={cat.id}>
                            <Link
                              to={`/category/${cat.slug}`}
                              onClick={() => setCatMenuOpen(false)}
                              className="block py-1.5 text-sm text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
                            >
                              {cat.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#D4AF37] mb-3 border-b border-white/[0.08] pb-2">
                        الحقائب النسائية
                      </p>
                      <ul className="space-y-1.5">
                        {bagCategories.map((cat) => (
                          <li key={cat.id}>
                            <Link
                              to={`/category/${cat.slug}`}
                              onClick={() => setCatMenuOpen(false)}
                              className="block py-1.5 text-sm text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
                            >
                              {cat.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/products?group=shoes"
              className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
            >
              الأحذية
            </Link>
            <Link
              to="/products?group=bags"
              className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
            >
              الحقائب
            </Link>
            <Link
              to="/products?offers=true"
              className="text-[#E5C76B] hover:text-[#FAF8F5] transition-colors whitespace-nowrap shrink-0"
            >
              العروض
            </Link>
          </nav>

          {/* Action Icons Zone */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="بحث في المتجر"
              className="h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <Search className="w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[1.75]" />
            </button>

            {user && (
              <NotificationCenter
                mode="customer"
                notifications={customerNotifications}
                onMarkRead={markCustomerNotificationRead}
                onMarkAllRead={markAllCustomerNotificationsRead}
                onDelete={deleteCustomerNotification}
                onClearRead={clearReadCustomerNotifications}
                onRequestBrowserAlerts={requestBrowserNotifications}
                archivePath="/account#notifications"
              />
            )}

            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'حسابي الشخصي' : 'تسجيل الدخول'}
              className="h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <User className="w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[1.75]" />
            </Link>

            <Link
              to="/favorites"
              aria-label="المفضلة"
              className="relative h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <Heart className="w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[1.75]" />
              {favorites.length > 0 && (
                <span className="absolute top-1 left-0.5 sm:top-1.5 sm:left-1.5 min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {favorites.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="سلة المشتريات"
              className="relative h-10 w-8 min-[360px]:w-9 sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px] sm:w-5 sm:h-5 stroke-[1.75]" />
              {cartCount > 0 && (
                <span className="absolute top-1 left-0.5 sm:top-1.5 sm:left-1.5 min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Inline Expandable Smart Search Bar + Live Suggestions */}
        {searchOpen && (
          <div className="relative z-40 bg-[#121216] border-b border-[#D4AF37]/25 px-4 py-3 shadow-2xl">
            <div className="max-w-3xl mx-auto space-y-3">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحثي بالاسم، اللون، المقاس (مثال: كعب أسود 38)..."
                    autoFocus
                    className="w-full h-11 pr-10 pl-4 rounded-lg bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] placeholder-[#7C776E] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#E5C76B] transition-colors whitespace-nowrap"
                >
                  بحث
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="إغلاق البحث"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              {/* Empty Query: Quick Popular Search Suggestions */}
              {!trimmedSearch && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs text-[#B5B0A6]">بحث سريع شائع:</p>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_SEARCH_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleChipClick(chip)}
                        className="min-h-[36px] px-3.5 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#FAF8F5] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Smart Results */}
              {trimmedSearch && (
                <div className="rounded-xl bg-[#0E0E12] border border-white/[0.08] overflow-hidden max-h-[60dvh] flex flex-col">
                  {liveResults.length === 0 ? (
                    <div className="p-5 text-center space-y-3">
                      <p className="text-sm font-medium text-[#FAF8F5]">
                        لم نجد نتائج مطابقة لـ «{trimmedSearch}»
                      </p>
                      <p className="text-xs text-[#B5B0A6]">
                        جرّبي البحث بكلمات أبسط مثل اللون أو النوع أو المقاس:
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {POPULAR_SEARCH_CHIPS.slice(0, 4).map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleChipClick(chip)}
                            className="min-h-[34px] px-3 rounded-lg bg-[#19191F] border border-white/10 text-xs text-[#D4AF37] hover:border-[#D4AF37]/60 transition-colors"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {hasPartialFallbackOnly && (
                        <div className="px-4 py-2 bg-[#19191F] border-b border-white/[0.06] text-xs text-[#D4AF37]">
                          لم يتطابق منتج واحد مع كل الكلمات — هذه أقرب النتائج المتوفرة
                        </div>
                      )}

                      <div className="divide-y divide-white/[0.06] overflow-y-auto">
                        {topLiveResults.map((res) => {
                          const { product, matchedColors, matchedSizes } = res;
                          const thumb = product.images[0] || product.colors[0]?.imageUrl || '';
                          return (
                            <Link
                              key={product.id}
                              to={`/product/${product.id}`}
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-white/[0.04] transition-colors"
                            >
                              <div className="w-12 h-14 rounded-lg overflow-hidden bg-[#19191F] border border-white/[0.08] shrink-0">
                                {thumb && (
                                  <SafeImage
                                    src={thumb}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="text-sm font-semibold text-[#FAF8F5] truncate">
                                  {product.name}
                                </p>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#B5B0A6]">
                                  <span>{product.categoryName}</span>
                                  {matchedColors.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#E5C76B]">
                                        لون: {matchedColors.join('، ')}
                                      </span>
                                    </>
                                  )}
                                  {matchedSizes.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-emerald-300 tabular-nums">
                                        متوفر مقاس {matchedSizes.join('، ')}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <p className="text-xs sm:text-sm font-bold text-[#D4AF37] tabular-nums">
                                  {formatSYP(product.price)}
                                </p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/products?q=${encodeURIComponent(trimmedSearch)}`);
                        }}
                        className="min-h-[44px] px-4 bg-[#19191F] border-t border-white/[0.08] text-xs font-bold text-[#D4AF37] hover:bg-[#22222A] transition-colors flex items-center justify-center gap-2"
                      >
                        <span className="tabular-nums">
                          عرض كل النتائج ({liveResults.length})
                        </span>
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Click-away backdrop for expanded search bar */}
      {searchOpen && (
        <div
          onClick={() => setSearchOpen(false)}
          aria-hidden="true"
          className="fixed inset-x-0 top-14 md:top-16 bottom-0 bg-black/50 backdrop-blur-[1px] z-30"
        />
      )}

      {/* Mobile Drawer Navigation (Android WebView friendly) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-80 max-w-[85vw] h-full bg-[#0E0E12] border-l border-[#D4AF37]/20 flex flex-col overflow-y-auto z-10">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
              <PicassoLogo showArabic size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#B5B0A6] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-6 flex-1">
              <div className="space-y-1">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#FAF8F5] hover:bg-white/[0.05]"
                >
                  الصفحة الرئيسية
                </Link>
                <Link
                  to="/products"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#FAF8F5] hover:bg-white/[0.05]"
                >
                  جميع المنتجات
                </Link>
                <Link
                  to="/products?offers=true"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#D4AF37] hover:bg-white/[0.05]"
                >
                  العروض والخصومات
                </Link>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#D4AF37] px-3 mb-2">الأحذية النسائية</p>
                <div className="space-y-0.5">
                  {shoeCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#B5B0A6] hover:text-[#FAF8F5] hover:bg-white/[0.04]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#D4AF37] px-3 mb-2">الحقائب النسائية</p>
                <div className="space-y-0.5">
                  {bagCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#B5B0A6] hover:text-[#FAF8F5] hover:bg-white/[0.04]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] space-y-1">
                <Link
                  to={user ? '/account' : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#FAF8F5] hover:bg-white/[0.05]"
                >
                  {user ? 'حسابي الشخصي' : 'تسجيل الدخول / إنشاء حساب'}
                </Link>
                <Link
                  to="/account/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#B5B0A6] hover:bg-white/[0.05]"
                >
                  طلباتي
                </Link>
                <Link
                  to="/account/reservations"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#B5B0A6] hover:bg-white/[0.05]"
                >
                  حجوزاتي
                </Link>
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#B5B0A6] hover:bg-white/[0.05]"
                >
                  تواصل معنا
                </Link>
                {canAccessAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center min-h-[44px] px-3 rounded-lg text-sm text-[#D4AF37] hover:bg-white/[0.05]"
                  >
                    لوحة تحكم الإدارة
                  </Link>
                )}
              </div>

              <div className="pt-2">
                <PWAInstallButton variant="card" />
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
