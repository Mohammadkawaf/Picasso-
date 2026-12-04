import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, MessageCircle, ArrowRight, Clock } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { buildStoreWhatsAppSupportUrl } from '../../config/storeConfig';

export const ContactPage: React.FC = () => {
  const { storeSettings } = useStore();
  const whatsappTarget = storeSettings.whatsappNumber || storeSettings.contactPhone;
  const whatsappHref = buildStoreWhatsAppSupportUrl(
    whatsappTarget,
    `مرحباً فريق ${storeSettings.storeName}، لدي استفسار بخصوص منتجات المتجر.`
  );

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
        <div className="border-b border-white/[0.08] pb-5">
          <h1 className="text-2xl font-bold text-[#FAF8F5]">تواصل معنا</h1>
          <p className="text-sm text-[#B5B0A6] mt-1">
            يسعدنا الرد على استفساراتكِ حول المقاسات، التوافر، الطلبات، والحجوزات في {storeSettings.storeName}.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-[#19191F] border border-white/[0.06] space-y-2">
            <div className="flex items-center gap-2 text-[#D4AF37] text-sm font-bold">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>عنوان المتجر الرسمي</span>
            </div>
            <p className="text-sm text-[#FAF8F5] leading-relaxed">
              {storeSettings.officialPickupAddress}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#19191F] border border-white/[0.06] space-y-2">
            <div className="flex items-center gap-2 text-[#D4AF37] text-sm font-bold">
              <Clock className="w-4 h-4 shrink-0" />
              <span>أوقات الاستلام والخدمة</span>
            </div>
            <p className="text-sm text-[#FAF8F5]">يومياً من الساعة 10:30 صباحاً حتى 9:30 مساءً</p>
          </div>

          <div className="p-5 rounded-xl bg-[#19191F] border border-white/[0.06] space-y-2">
            <div className="flex items-center gap-2 text-[#D4AF37] text-sm font-bold">
              <Phone className="w-4 h-4 shrink-0" />
              <span>رقم الهاتف</span>
            </div>
            <p className="text-sm text-[#FAF8F5] tabular-nums" dir="ltr">
              {storeSettings.contactPhone}
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#19191F] border border-white/[0.06] space-y-2">
            <div className="flex items-center gap-2 text-[#D4AF37] text-sm font-bold">
              <Mail className="w-4 h-4 shrink-0" />
              <span>البريد الإلكتروني</span>
            </div>
            <p className="text-sm text-[#FAF8F5]" dir="ltr">
              {storeSettings.contactEmail}
            </p>
          </div>
        </div>

        {whatsappTarget && (
          <div className="pt-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-emerald-500 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              <span>مراسلة خدمة العملاء عبر واتساب</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
