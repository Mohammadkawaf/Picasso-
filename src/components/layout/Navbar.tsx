import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, User, Heart, ShoppingBag, Menu, X, ChevronDown, Bell } from 'lucide-react';
import { PicassoLogo } from '../common/PicassoLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { useStore } from '../../context/StoreContext';

export const Navbar: React.FC = () => {
  const {
    cart,
    favorites,
    categories,
    user,
    canAccessAdmin,
    setIsCartOpen,
    customerNotifications,
    markCustomerNotificationRead,
    requestBrowserNotifications,
  } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadNotifCount = customerNotifications.filter((n) => !n.isRead).length;
  const shoeCategories = categories.filter((c) => c.group === 'shoes');
  const bagCategories = categories.filter((c) => c.group === 'bags');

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

  return (
    <>
      <header className="sticky top-0 z-40 h-13 md:h-16 bg-[#0A0A0C]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Mobile Menu Trigger + Brand Wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح قائمة التصنيفات"
              className="md:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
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
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="hidden lg:block">
              <PWAInstallButton variant="compact" />
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="بحث في المتجر"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <Search className="w-5 h-5 stroke-[1.75]" />
            </button>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="الإشعارات"
                  className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
                >
                  <Bell className="w-5 h-5 stroke-[1.75]" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute left-0 top-full mt-2 w-80 max-w-[90vw] bg-[#121216] border border-[#D4AF37]/30 rounded-2xl shadow-2xl p-4 z-50 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                      <span className="text-xs font-bold text-[#D4AF37]">إشعاراتي</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void requestBrowserNotifications()}
                          className="text-[11px] font-medium text-[#D4AF37] hover:underline"
                        >
                          تفعيل تنبيهات الجهاز
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="إغلاق الإشعارات"
                          className="text-[#B5B0A6] hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {customerNotifications.length === 0 ? (
                      <p className="text-xs text-[#7C776E] py-4 text-center">
                        لا توجد إشعارات جديدة حالياً.
                      </p>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-2">
                        {customerNotifications.slice(0, 6).map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              void markCustomerNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.referenceType === 'reservation') {
                                navigate('/account/reservations');
                              } else {
                                navigate('/account/orders');
                              }
                            }}
                            className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                              n.isRead
                                ? 'bg-[#19191F]/50 border-white/[0.05] text-[#B5B0A6]'
                                : 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#FAF8F5]'
                            }`}
                          >
                            <p className="text-xs font-bold">{n.title}</p>
                            <p className="text-[11px] text-[#B5B0A6] mt-0.5 leading-relaxed">
                              {n.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'حسابي الشخصي' : 'تسجيل الدخول'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <User className="w-5 h-5 stroke-[1.75]" />
            </Link>

            <Link
              to="/favorites"
              aria-label="المفضلة"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <Heart className="w-5 h-5 stroke-[1.75]" />
              {favorites.length > 0 && (
                <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {favorites.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="سلة المشتريات"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#FAF8F5] hover:text-[#D4AF37] transition-colors"
            >
              <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Inline Expandable Search Bar */}
        {searchOpen && (
          <div className="bg-[#121216] border-b border-[#D4AF37]/25 px-4 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-3xl mx-auto flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحثي عن أحذية كعب عالي، حقائب يد، محافظ..."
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
          </div>
        )}
      </header>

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
