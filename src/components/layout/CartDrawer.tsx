import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { SafeImage } from '../common/SafeImage';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    user,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setIsCartOpen(false)}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="سلة المشتريات"
        className="relative w-full max-w-md h-full bg-[#101014] border-r border-[#D4AF37]/20 flex flex-col z-10 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-base font-bold text-[#FAF8F5]">سلة المشتريات</h2>
            <span className="text-xs text-[#B5B0A6] tabular-nums">({cart.length})</span>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="إغلاق السلة"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-[#7C776E] mb-4 stroke-[1.25]" />
              <p className="text-base font-semibold text-[#FAF8F5] mb-1">
                سلة المشتريات فارغة حالياً
              </p>
              <p className="text-sm text-[#B5B0A6] mb-6">
                اكتشفي تشكيلتنا المختارة من الأحذية والحقائب الفاخرة.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/products');
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#E5C76B] transition-colors"
              >
                تسوقي الآن
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="flex gap-3.5 p-3 rounded-xl bg-[#16161B] border border-white/[0.06]"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#1D1D24] shrink-0">
                  <SafeImage
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#FAF8F5] line-clamp-1">
                      {item.product.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`حذف ${item.product.name}`}
                      className="min-h-[36px] min-w-[36px] -mt-1 -ml-1 flex items-center justify-center text-[#7C776E] hover:text-red-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-[#B5B0A6] mt-0.5">
                    اللون: {item.selectedColor.name}
                    {item.selectedSize ? ` · المقاس: ${item.selectedSize}` : ''}
                  </p>

                  <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                      {formatSYP(item.product.price * item.quantity)}
                    </span>

                    <div className="flex items-center border border-white/10 rounded-lg bg-[#0E0E12]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                        aria-label="إنقاص الكمية"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#FAF8F5] hover:text-[#D4AF37]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                        aria-label="زيادة الكمية"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#FAF8F5] hover:text-[#D4AF37]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-white/[0.08] bg-[#0D0D10] space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#B5B0A6]">المجموع التقديري</span>
              <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
                {formatSYP(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                if (!user) {
                  showToast('يرجى تسجيل الدخول أو إنشاء حساب لإتمام الطلب', 'info');
                  navigate(`/login?redirect=${encodeURIComponent('/checkout')}`);
                  return;
                }
                navigate('/checkout');
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] active:scale-[0.99] transition-all"
            >
              متابعة مسار الطلب
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
