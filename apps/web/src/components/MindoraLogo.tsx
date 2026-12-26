import React, { useId } from 'react';

interface MindoraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  animated?: boolean;
}

export const MindoraLogo: React.FC<MindoraLogoProps> = ({
  size = 'md',
  showText = true,
  animated = false,
}) => {
  const gradId = useId();
  const iconSize = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-11 w-11' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${iconSize} shrink-0 ${animated ? 'animate-bot-bob' : ''}`}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5146C8" />
            <stop offset="100%" stopColor="#8585F5" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill={`url(#${gradId})`} />
        <path
          d="M9.5 26.5V13.5L16.5 20.5L23.5 13.5V26.5"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="29.5" cy="13.5" r="2.75" fill="#C7C9FF" />
        <circle cx="29.5" cy="26.5" r="2.75" fill="#FFFFFF" />
        <path d="M29.5 16.5V23.5" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
      </svg>
      {showText && (
        <span className={`font-editorial tracking-tight text-[#17182D] ${textSize}`}>
          mindora<span className="text-[#5146C8]">.</span>
        </span>
      )}
    </span>
  );
};
