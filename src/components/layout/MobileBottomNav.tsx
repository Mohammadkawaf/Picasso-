import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Grid, Heart, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const { cart, favorites, setIsCartOpen, user } = useStore();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname.startsWith(path);

  return (
    <nav
      aria-label="التنقل السريع للهاتف"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#0A0A0C]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center"
    >
      <Link
        to="/"
        className={`flex flex-col items-center justify-center min-h-[44px] ${
          isActive('/') ? 'text-[#D4AF37]' : 'text-[#B5B0A6]'
        }`}
      >
        <Home className="w-5 h-5 stroke-[1.75]" />
        <span className="text-[10px] font-medium mt-0.5">الرئيسية</span>
      </Link>

      <Link
        to="/products"
        className={`flex flex-col items-center justify-center min-h-[44px] ${
          isActive('/products') || isActive('/category') ? 'text-[#D4AF37]' : 'text-[#B5B0A6]'
        }`}
      >
        <Grid className="w-5 h-5 stroke-[1.75]" />
        <span className="text-[10px] font-medium mt-0.5">التصنيفات</span>
      </Link>

      <Link
        to="/favorites"
        className={`relative flex flex-col items-center justify-center min-h-[44px] ${
          isActive('/favorites') ? 'text-[#D4AF37]' : 'text-[#B5B0A6]'
        }`}
      >
        <Heart className="w-5 h-5 stroke-[1.75]" />
        <span className="text-[10px] font-medium mt-0.5">المفضلة</span>
        {favorites.length > 0 && (
          <span className="absolute top-1 left-4 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[9px] font-bold flex items-center justify-center tabular-nums">
            {favorites.length}
          </span>
        )}
      </Link>

      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        className="relative flex flex-col items-center justify-center min-h-[44px] text-[#B5B0A6] active:text-[#D4AF37]"
      >
        <ShoppingBag className="w-5 h-5 stroke-[1.75]" />
        <span className="text-[10px] font-medium mt-0.5">السلة</span>
        {cartCount > 0 && (
          <span className="absolute top-1 left-4 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D4AF37] text-[#0A0A0C] text-[9px] font-bold flex items-center justify-center tabular-nums">
            {cartCount}
          </span>
        )}
      </button>

      <Link
        to={user ? '/account' : '/login'}
        className={`flex flex-col items-center justify-center min-h-[44px] ${
          isActive('/account') || isActive('/login') ? 'text-[#D4AF37]' : 'text-[#B5B0A6]'
        }`}
      >
        <User className="w-5 h-5 stroke-[1.75]" />
        <span className="text-[10px] font-medium mt-0.5">حسابي</span>
      </Link>
    </nav>
  );
};
