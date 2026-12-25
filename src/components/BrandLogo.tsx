import React from 'react';

export const OFFICIAL_LOGO_SRC =
  '/assets/aistudio/Capacity_Connect__One_Nation__One_Education_7385593c.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  showTagline?: boolean;
  wordmarkClassName?: string;
  taglineClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-20 w-20',
  xl: 'h-28 w-28',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showWordmark = true,
  showTagline = false,
  wordmarkClassName = 'font-display text-base font-bold tracking-tight text-[#2F3E46] whitespace-nowrap',
  taglineClassName = 'mt-0.5 text-[10px] font-medium text-[#52796F] whitespace-nowrap',
}) => (
  <span className="inline-flex items-center gap-2.5 shrink-0">
    <img
      src={OFFICIAL_LOGO_SRC}
      alt="CAPACITY CONNECT — One Nation, One Education"
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-md object-contain bg-[#FAF8F4] border border-[#E3E0D8]/60`}
    />
    {(showWordmark || showTagline) && (
      <span className="flex flex-col leading-none text-left">
        {showWordmark && <span className={wordmarkClassName}>CAPACITY CONNECT</span>}
        {showTagline && <span className={taglineClassName}>One Nation, One Education</span>}
      </span>
    )}
  </span>
);
