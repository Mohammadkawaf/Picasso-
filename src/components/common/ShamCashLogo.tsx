import React from 'react';

export const ShamCashLogo: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const titleSize = size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className={`${boxSize} rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#9E7B16] flex items-center justify-center shadow-sm shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="w-6 h-6 text-[#0A0A0C]" fill="none">
          <rect
            x="4.5"
            y="7.5"
            width="23"
            height="17"
            rx="3.5"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="M4.5 13H27.5"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <circle cx="21.5" cy="18.5" r="2.2" fill="currentColor" />
        </svg>
      </div>
      <div className="leading-tight">
        <p className={`${titleSize} font-bold text-[#FAF8F5]`}>شام كاش</p>
        <p className="text-[11px] font-medium text-[#D4AF37] tracking-wide" dir="ltr">
          ShamCash
        </p>
      </div>
    </div>
  );
};
