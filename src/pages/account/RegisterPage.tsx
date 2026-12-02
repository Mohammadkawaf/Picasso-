import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { PicassoLogo } from '../../components/common/PicassoLogo';
import { sanitizeRedirectPath } from '../../utils/authRedirect';

export const RegisterPage: React.FC = () => {
  const { registerWithPassword, showToast } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(searchParams.get('redirect'));

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim() || !email.trim() || !phone.trim() || !password || !confirmPassword) {
      setError('يرجى تعبئة جميع الحقول المطلوبة لإنشاء الحساب.');
      showToast('يرجى إكمال كافة الحقول', 'error');
      return;
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 8) {
      setError('يرجى إدخال رقم هاتف صحيح للتواصل عبر واتساب عند تأكيد الطلب.');
      showToast('رقم الهاتف غير مكتمل', 'error');
      return;
    }

    if (password.length < 6) {
      setError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
      return;
    }

    if (password !== confirmPassword) {
      setError('كلمة المرور وتأكيد كلمة المرور غير متطابقتين.');
      showToast('كلمتا المرور غير متطابقتين', 'error');
      return;
    }

    if (!acceptedTerms) {
      setError('يرجى الموافقة على الشروط والخصوصية للمتابعة.');
      showToast('الموافقة على الشروط والخصوصية مطلوبة', 'error');
      return;
    }

    setError('');
    const result = await registerWithPassword({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
    });
    if (result === 'signed_in') {
      navigate(redirectTarget || '/account', { replace: true });
    } else if (result === 'confirm_email') {
      navigate(
        redirectTarget
          ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
          : '/login',
        { replace: true }
      );
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-10 sm:py-14 pb-24">
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <PicassoLogo showArabic size="md" />
          <h1 className="text-xl font-bold text-[#FAF8F5] pt-2">إنشاء حساب جديد</h1>
          <p className="text-xs text-[#B5B0A6]">
            {redirectTarget
              ? 'أنشئي حسابكِ للعودة مباشرة إلى إتمام طلبكِ أو حجزكِ في بيكاسو.'
              : 'انضمي إلى عالم بيكاسو للاستفادة من الحجز المجاني ومتابعة طلباتكِ بسهولة.'}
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
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#B5B0A6]">
              الاسم الكامل *
            </label>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="أدخلي اسمكِ الكامل"
              className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#B5B0A6]">
                البريد الإلكتروني *
              </label>
              <input
                id="reg-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-phone" className="block text-xs font-medium text-[#B5B0A6]">
                رقم الهاتف *
              </label>
              <input
                id="reg-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09XX XXX XXX"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-pass" className="block text-xs font-medium text-[#B5B0A6]">
                كلمة المرور *
              </label>
              <input
                id="reg-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#B5B0A6]">
                تأكيد كلمة المرور *
              </label>
              <input
                id="reg-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعيدي إدخال كلمة المرور"
                className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 pt-1 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#D4AF37] rounded cursor-pointer"
            />
            <span className="text-xs text-[#B5B0A6] leading-relaxed">
              أوافق على الشروط والأحكام وسياسة الخصوصية الخاصة بمتجر PICASSO – بيكاسو.
            </span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold hover:bg-[#E5C76B] transition-colors"
          >
            إنشاء الحساب
          </button>
        </form>

        <div className="pt-4 border-t border-white/[0.08] text-center text-xs text-[#B5B0A6]">
          لديكِ حساب بالفعل؟{' '}
          <Link
            to={
              redirectTarget
                ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
                : '/login'
            }
            className="text-[#D4AF37] font-semibold hover:underline"
          >
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
};
