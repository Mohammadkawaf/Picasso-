import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PicassoLogo } from '../../components/common/PicassoLogo';
import { sanitizeRedirectPath } from '../../utils/authRedirect';

export const LoginPage: React.FC = () => {
  const { loginWithPassword, showToast } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(searchParams.get('redirect'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      showToast('يرجى تعبئة جميع الحقول المطلوبة', 'error');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.');
      return;
    }
    setError('');
    const ok = await loginWithPassword(email.trim(), password);
    if (ok) {
      navigate(redirectTarget || '/account', { replace: true });
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 pb-24">
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <PicassoLogo showArabic size="md" />
          <h1 className="text-xl font-bold text-[#FAF8F5] pt-2">تسجيل الدخول</h1>
          <p className="text-xs text-[#B5B0A6]">
            {redirectTarget
              ? 'سجّلي الدخول للعودة مباشرة إلى إتمام طلبكِ أو حجزكِ في بيكاسو.'
              : 'أدخلي بياناتكِ للوصول إلى حسابكِ، طلباتكِ، وحجوزاتكِ في بيكاسو.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-[#B5B0A6]">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-pass" className="block text-xs font-medium text-[#B5B0A6]">
                كلمة المرور
              </label>
              <Link
                to="/forgot-password"
                className="text-xs text-[#D4AF37] hover:text-[#E5C76B]"
              >
                نسيت كلمة المرور؟
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="login-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] transition-colors"
          >
            دخول إلى الحساب
          </button>
        </form>

        <div className="pt-4 border-t border-white/[0.08] text-center text-xs text-[#B5B0A6]">
          ليس لديكِ حساب بعد؟{' '}
          <Link
            to={
              redirectTarget
                ? `/register?redirect=${encodeURIComponent(redirectTarget)}`
                : '/register'
            }
            className="text-[#D4AF37] font-semibold hover:underline"
          >
            إنشاء حساب جديد
          </Link>
        </div>
      </div>
    </div>
  );
};
