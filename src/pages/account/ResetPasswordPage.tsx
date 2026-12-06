import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, CheckCircle2, ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PicassoLogo } from '../../components/common/PicassoLogo';

export const ResetPasswordPage: React.FC = () => {
  const {
    user,
    isSupabaseEnabled,
    isAuthLoading,
    isPasswordRecovery,
    updatePassword,
    showToast,
  } = useStore();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.');
      showToast('كلمة المرور قصيرة جداً', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      showToast('كلمتا المرور غير متطابقتين', 'error');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const ok = await updatePassword(newPassword);
      if (ok) {
        setUpdated(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSupabaseEnabled && isAuthLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin mx-auto" />
        <p className="text-sm text-[#B5B0A6]">جاري التحقق من رابط استعادة كلمة المرور...</p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 pb-24">
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <PicassoLogo showArabic size="sm" />
        </div>

        {updated ? (
          <div className="text-center space-y-4 py-2">
            <CheckCircle2 className="w-12 h-12 text-[#D4AF37] mx-auto stroke-[1.5]" />
            <h1 className="text-xl font-bold text-[#FAF8F5]">تم تحديث كلمة المرور</h1>
            <p className="text-sm text-[#B5B0A6] leading-relaxed">
              تم حفظ كلمة المرور الجديدة بنجاح ويمكنكِ متابعة التسوق أو استعراض حسابكِ الآن.
            </p>
            <Link
              to="/account"
              className="inline-flex items-center justify-center w-full min-h-[46px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] transition-colors"
            >
              الانتقال إلى حسابي
            </Link>
          </div>
        ) : isSupabaseEnabled && !user && !isPasswordRecovery ? (
          <div className="text-center space-y-4 py-2">
            <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto stroke-[1.5]" />
            <h1 className="text-xl font-bold text-[#FAF8F5]">الرابط غير صالح أو منتهي</h1>
            <p className="text-xs text-[#B5B0A6] leading-relaxed">
              يرجى طلب رابط استعادة جديد من صفحة «نسيت كلمة المرور» وفتحه من البريد الإلكتروني مباشرة.
            </p>
            <Link
              to="/forgot-password"
              className="inline-flex items-center justify-center w-full min-h-[46px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] transition-colors"
            >
              طلب رابط استعادة جديد
            </Link>
          </div>
        ) : (
          <>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة لتسجيل الدخول</span>
            </Link>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#FAF8F5]">تعيين كلمة مرور جديدة</h1>
              <p className="text-xs text-[#B5B0A6] leading-relaxed">
                أدخلي كلمة المرور الجديدة لحسابكِ في بيكاسو ثم أكّديها للمتابعة.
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
                <label htmlFor="reset-pass" className="block text-xs font-medium text-[#B5B0A6]">
                  كلمة المرور الجديدة *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-pass"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    autoComplete="new-password"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm"
                  className="block text-xs font-medium text-[#B5B0A6]"
                >
                  تأكيد كلمة المرور الجديدة *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7C776E] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="أعيدي كتابة كلمة المرور"
                    autoComplete="new-password"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? 'جاري حفظ كلمة المرور...' : 'حفظ كلمة المرور الجديدة'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
