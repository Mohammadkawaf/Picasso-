import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) return null;
  if (!canPromptInstall && !isIos) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
    } else if (isIos) {
      setShowIosGuide((prev) => !prev);
    }
  };

  return (
    <div className={`relative ${className}`}>
      {variant === 'card' ? (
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
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] hover:bg-[#D4AF37]/20 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Download size={14} />
          <span>تثبيت التطبيق</span>
        </button>
      )}

      {showIosGuide && isIos && (
        <div className="mt-2 p-3 rounded-xl bg-[#16161B] border border-[#D4AF37]/30 text-xs text-[#E7E2D8] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#D4AF37]">للتثبيت على آيفون (Safari):</span>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="text-[#9C978E] hover:text-[#FAF8F5]"
              aria-label="إغلاق"
            >
              <X size={14} />
            </button>
          </div>
          <p className="leading-relaxed">
            اضغطي على زر المشاركة في أسفل المتصفح ثم اختاري <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
          </p>
        </div>
      )}
    </div>
  );
};
