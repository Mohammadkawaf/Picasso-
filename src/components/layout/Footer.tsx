import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, ShieldCheck, Navigation } from 'lucide-react';
import { PicassoLogo } from '../common/PicassoLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { useStore } from '../../context/StoreContext';
import { buildGoogleMapsDirectionsUrl } from '../../utils/storeMaps';

export const Footer: React.FC = () => {
  const { categories, canAccessAdmin, storeSettings } = useStore();
  const shoeCategories = categories.filter((c) => c.group === 'shoes');
  const bagCategories = categories.filter((c) => c.group === 'bags');
  const mapsDirectionsUrl = buildGoogleMapsDirectionsUrl(storeSettings);

  return (
    <footer className="bg-[#08080A] border-t border-white/[0.08] pt-14 pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/[0.08]">
          {/* Brand Info */}
          <div className="space-y-4">
            <PicassoLogo showArabic size="md" />
            <p className="text-sm text-[#B5B0A6] leading-relaxed">
              دار متخصصة في الأحذية والحقائب النسائية الفاخرة. نصمم وننتقي قطعاً تجمع بين الحرفية العالية والأناقة العصرية لتبدأ أناقتكِ من أدق التفاصيل.
            </p>
            <PWAInstallButton variant="card" />
            {canAccessAdmin && (
              <div className="pt-2">
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#D4AF37] hover:text-[#E5C76B] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>الدخول إلى لوحة تحكم الإدارة</span>
                </Link>
              </div>
            )}
          </div>

          {/* Shoes Categories */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] mb-4">الأحذية النسائية</h3>
            <ul className="space-y-2.5 text-sm text-[#B5B0A6]">
              {shoeCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="hover:text-[#D4AF37] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Bags Categories */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] mb-4">الحقائب النسائية</h3>
            <ul className="space-y-2.5 text-sm text-[#B5B0A6]">
              {bagCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="hover:text-[#D4AF37] transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Address */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] mb-4">تواصل معنا</h3>
            <ul className="space-y-3 text-sm text-[#B5B0A6]">
              <li className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
                  <span>{storeSettings.officialPickupAddress}</span>
                </div>
                <a
                  href={mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37]/12 border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>عرض الموقع على خرائط جوجل</span>
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span dir="ltr" className="tabular-nums">
                  {storeSettings.contactPhone}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span dir="ltr">{storeSettings.contactEmail}</span>
              </li>
            </ul>

            <div className="mt-5 pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#B5B0A6]">
              <Link to="/account" className="hover:text-[#D4AF37] transition-colors">
                حسابي
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/contact" className="hover:text-[#D4AF37] transition-colors">
                تواصل معنا
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/privacy" className="hover:text-[#D4AF37] transition-colors">
                الخصوصية
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/terms" className="hover:text-[#D4AF37] transition-colors">
                الشروط والأحكام
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7C776E]">
          <p>© {new Date().getFullYear()} PICASSO – بيكاسو. جميع الحقوق محفوظة.</p>
          <p>الأسعار معتمدة بالليرة السورية (SYP)</p>
        </div>
      </div>
    </footer>
  );
};
