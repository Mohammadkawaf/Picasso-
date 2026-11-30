import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const ForgotPasswordPage: React.FC = () => {
  const { requestPasswordReset, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      showToast('يرجى التحقق من البريد الإلكتروني', 'error');
      return;
    }
    setError('');
    const ok = await requestPasswordReset(email.trim());
    if (ok) {
      setSent(true);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 pb-24">
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لتسجيل الدخول</span>
        </Link>

        {sent ? (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="w-12 h-12 text-[#D4AF37] mx-auto stroke-[1.5]" />
            <h1 className="text-xl font-bold text-[#FAF8F5]">تحققي من بريدكِ الإلكتروني</h1>
            <p className="text-sm text-[#B5B0A6] leading-relaxed">
              أرسلنا تعليمات إعادة تعيين كلمة المرور إلى{' '}
              <span className="text-[#FAF8F5] font-medium" dir="ltr">
                {email}
              </span>
              .
            </p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
            >
              العودة إلى تسجيل الدخول
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#FAF8F5]">نسيت كلمة المرور</h1>
              <p className="text-xs text-[#B5B0A6] leading-relaxed">
                أدخلي بريدكِ الإلكتروني المسجل وسنرسل لكِ رابطاً لاستعادة كلمة المرور.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="block text-xs font-medium text-[#B5B0A6]">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="forgot-email"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] transition-colors"
              >
                إرسال رابط الاستعادة
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
