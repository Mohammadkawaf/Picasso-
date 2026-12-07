import React from 'react';

interface PicassoLogoProps {
  showArabic?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const PicassoLogo: React.FC<PicassoLogoProps> = ({
  showArabic = false,
  size = 'md',
}) => {
  const sizeClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl tracking-[0.26em]'
      : size === 'sm'
      ? 'text-base sm:text-lg tracking-[0.16em] sm:tracking-[0.22em]'
      : 'text-base sm:text-xl md:text-2xl tracking-[0.14em] sm:tracking-[0.24em]';

  if (!showArabic) {
    return (
      <span
        className={`font-brand font-semibold text-[#D4AF37] uppercase whitespace-nowrap shrink-0 select-none ${sizeClass}`}
        dir="ltr"
      >
        PICASSO
      </span>
    );
  }

  return (
    <span className="inline-flex items-baseline gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`font-brand font-semibold text-[#D4AF37] uppercase ${sizeClass}`}
        dir="ltr"
      >
        PICASSO
      </span>
      <span className="text-[#7C776E]" aria-hidden="true">
        ·
      </span>
      <span className="font-editorial text-lg text-[#FAF8F5]">بيكاسو</span>
    </span>
  );
};
