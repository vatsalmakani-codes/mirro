import React from 'react';

interface MindoraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const MindoraLogo: React.FC<MindoraLogoProps> = ({ size = 'md', showText = true }) => {
  const iconSize = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        className={`${iconSize} shrink-0`}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="#D94E28" />
        <path
          d="M9 24V12L15.5 18.5L22 12V24"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26.5" cy="12" r="2.5" fill="#FEF08A" />
        <circle cx="26.5" cy="24" r="2.5" fill="#FFFFFF" />
        <path d="M26.5 14.5V21.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {showText && (
        <span className={`font-editorial tracking-tight text-[#161618] ${textSize}`}>
          Mindora
        </span>
      )}
    </span>
  );
};
