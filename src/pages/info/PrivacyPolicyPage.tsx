import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const PrivacyPolicyPage: React.FC = () => {
  const { storeSettings } = useStore();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-24 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37] min-h-[44px]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة للرئيسية</span>
      </Link>

      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-5">
          <ShieldCheck className="w-7 h-7 text-[#D4AF37] shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-[#FAF8F5]">سياسة الخصوصية</h1>
            <p className="text-xs text-[#B5B0A6] mt-0.5">{storeSettings.storeName}</p>
          </div>
        </div>

        <div className="space-y-5 text-sm text-[#B5B0A6] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">1. البيانات التي نجمعها</h2>
            <p>
              عند إنشاء حساب أو تسجيل طلب أو حجز في متجر {storeSettings.storeName}، نجمع فقط البيانات الضرورية لإتمام خدمتكِ وهي: الاسم الكامل، البريد الإلكتروني، رقم الهاتف للتواصل عبر واتساب، والعنوان عند الحاجة.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">2. استخدام البيانات</h2>
            <p>
              تُستخدم بياناتكِ حصراً لتسجيل طلباتكِ، التحقق من تحويلات شام كاش، تثبيت الحجوزات المجانية لمدة 24 ساعة، وإرسال تأكيدات الجاهزية عبر واتساب أو الإشعارات داخل التطبيق. لا نشارك أو نبيع بيانات عملائنا لأي طرف ثالث.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">3. إيصالات الدفع وحمايتها</h2>
            <p>
              تُحفظ صور إيصالات التحويل عبر شام كاش في مساحة تخزين خاصة ومحمية، ولا يطّلع عليها سوى طاقم إدارة المتجر المخوّل بمطابقة الحوالات المالية.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">4. حقوقكِ والتواصل</h2>
            <p>
              يمكنكِ تعديل بيانات حسابكِ الشخصي في أي وقت من صفحة «حسابي»، أو التواصل معنا للاستفسار عبر{' '}
              <Link to="/contact" className="text-[#D4AF37] underline">
                صفحة تواصل معنا
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
