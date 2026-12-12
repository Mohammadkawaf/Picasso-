import React, { useState } from 'react';
import { Download, Smartphone, X, Share, MoreVertical, PlusSquare } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card' | 'banner';
  className?: string;
}

const BANNER_DISMISS_KEY = 'picasso_pwa_banner_dismissed_v1';

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIos, isAndroid, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem(BANNER_DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (isInstalled) return null;
  if (variant === 'banner' && bannerDismissed) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.sessionStorage.setItem(BANNER_DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <section
          aria-label="تثبيت تطبيق PICASSO"
          className={`bg-gradient-to-l from-[#181510] via-[#121216] to-[#121216] border-b border-[#D4AF37]/25 ${className}`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleClick}
              className="flex-1 min-w-0 flex items-center gap-3 text-right group"
            >
              <span className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#D4AF37] flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37] group-hover:text-[#0A0A0C] transition-colors">
                <Smartphone className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs sm:text-sm font-bold text-[#FAF8F5] truncate">
                  ثبّتي تطبيق PICASSO على هاتفكِ
                </span>
                <span className="block text-[11px] text-[#B5B0A6] truncate">
                  تصفّح أسرع ومتابعة فورية لحجوزاتكِ وطلباتكِ بنقرة واحدة
                </span>
              </span>
              <span className="shrink-0 min-h-[36px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold inline-flex items-center gap-1.5 group-hover:bg-[#E5C76B] transition-colors">
                <Download className="w-3.5 h-3.5" />
                <span>تثبيت</span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleDismissBanner}
              aria-label="إخفاء شريط التثبيت مؤقتاً"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#9C978E] hover:text-[#FAF8F5] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      ) : variant === 'card' ? (
        <div className={className}>
          <button
            type="button"
            onClick={handleClick}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#FAF8F5] hover:bg-[#D4AF37]/20 transition-colors text-right"
          >
            <span className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center shrink-0">
                <Smartphone size={18} />
              </span>
              <span>
                <span className="block text-sm font-bold text-[#FAF8F5]">تثبيت تطبيق PICASSO</span>
                <span className="block text-xs text-[#9C978E]">وصول سريع وتجربة شبيهة بتطبيق الهاتف</span>
              </span>
            </span>
            <Download size={16} className="text-[#D4AF37] shrink-0" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="تثبيت تطبيق PICASSO"
          title="تثبيت تطبيق PICASSO"
          className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0A0C] text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${className}`}
        >
          <Download size={14} className="shrink-0" />
          <span className="hidden min-[380px]:inline">تثبيت</span>
          <span className="hidden md:inline">التطبيق</span>
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="طريقة تثبيت تطبيق PICASSO"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#121216] border border-[#D4AF37]/35 p-6 space-y-4 text-right">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#D4AF37]" />
                <h2 className="text-base font-bold text-[#FAF8F5]">
                  تثبيت تطبيق PICASSO على جهازكِ
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="إغلاق"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B5B0A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <div className="space-y-3 text-xs sm:text-sm text-[#E7E2D8] leading-relaxed">
                <p className="text-[#D4AF37] font-bold">على أجهزة آيفون / آيباد (متصفح Safari):</p>
                <ol className="space-y-2.5 bg-[#19191F] rounded-xl p-4 border border-white/[0.06]">
                  <li className="flex items-start gap-2.5">
                    <Share className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>
                      اضغطي على زر <strong>المشاركة</strong> في أسفل المتصفح.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <PlusSquare className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>
                      اختاري <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong> ثم اضغطي إضافة.
                    </span>
                  </li>
                </ol>
              </div>
            ) : isAndroid ? (
              <div className="space-y-3 text-xs sm:text-sm text-[#E7E2D8] leading-relaxed">
                <p className="text-[#D4AF37] font-bold">على هواتف أندرويد (متصفح Chrome):</p>
                <ol className="space-y-2.5 bg-[#19191F] rounded-xl p-4 border border-white/[0.06]">
                  <li className="flex items-start gap-2.5">
                    <MoreVertical className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>
                      اضغطي على قائمة النقاط الثلاث <strong>(⋮)</strong> في أعلى يمين/يسار المتصفح.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Download className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span>
                      اختاري <strong>«تثبيت التطبيق» (Install app)</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-[#E7E2D8] leading-relaxed">
                <p className="text-[#D4AF37] font-bold">التثبيت من المتصفح:</p>
                <p className="bg-[#19191F] rounded-xl p-4 border border-white/[0.06]">
                  من قائمة المتصفح بالأعلى اختاري <strong>تثبيت التطبيق (Install PICASSO)</strong> أو أيقونة التثبيت الموجودة بجانب شريط العنوان لإضافته مباشرة إلى جهازكِ.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-bold hover:bg-[#E5C76B] transition-colors"
            >
              فهمت، شكراً
            </button>
          </div>
        </div>
      )}
    </>
  );
};
