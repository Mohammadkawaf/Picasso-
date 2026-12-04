import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { RESERVATION_DURATION_HOURS } from '../../config/storeConfig';

export const TermsPage: React.FC = () => {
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
          <FileText className="w-7 h-7 text-[#D4AF37] shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-[#FAF8F5]">الشروط والأحكام</h1>
            <p className="text-xs text-[#B5B0A6] mt-0.5">{storeSettings.storeName}</p>
          </div>
        </div>

        <div className="space-y-5 text-sm text-[#B5B0A6] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">1. نظام الطلب والدفع عبر شام كاش</h2>
            <p>
              جميع الأسعار معتمدة بالليرة السورية (SYP). بعد تسجيل الطلب، يُعرض رقم طلب مرجعي وتظهر بيانات حساب شام كاش الرسمي للمتجر. يبقى الطلب بانتظار المراجعة اليدوية لإثبات التحويل من قِبل الإدارة قبل تأكيد الدفع والتجهيز.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">2. نظام الحجز المجاني (24 ساعة)</h2>
            <p>
              تتيح الخدمة حجز القطعة المتوفرة مجاناً بدون أي رسوم لمدة {RESERVATION_DURATION_HOURS} ساعة حصراً اعتماداً على توقيت الخادم. في حال انتهاء المهلة دون إتمام الشراء أو الاستلام، يُلغى الحجز تلقائياً وتعود القطعة إلى المخزون المتاح.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">3. الاستلام من المتجر</h2>
            <p>
              يتم الاستلام من العنوان الرسمي المعتمد للمتجر:{' '}
              <strong className="text-[#FAF8F5]">{storeSettings.officialPickupAddress}</strong>، مع إبراز الرقم المرجعي للطلب أو الحجز ورسالة التأكيد عبر واتساب.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#D4AF37]">4. التبديل والمقاسات</h2>
            <p>
              يرجى التأكد من دليل المقاسات قبل تثبيت الطلب. يمكن معاينة القطعة عند الاستلام في المتجر، وتخضع أي حالة تبديل لتوافر المقاس المطلوب في المستودع.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
