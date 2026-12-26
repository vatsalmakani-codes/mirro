import React from 'react';
import { Search, X } from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';

export const SplashScreen: React.FC<{ message?: string }> = ({
  message = 'Preparing your Mindora studio...',
}) => (
  <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-[#F6F4EF] p-6">
    <div className="animate-pop-in flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        <span className="absolute h-16 w-16 rounded-2xl bg-[#D94E28]/15 animate-ping" />
        <MindoraLogo size="lg" animated />
      </div>
      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#E2DFD7]">
        <div className="animate-splash-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-[#D94E28] via-[#E55B34] to-[#1F6E58]" />
      </div>
      <p className="font-mono-tech text-[11px] font-medium tracking-wide text-[#65635D]">{message}</p>
    </div>
  </div>
);

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className = '',
}) => (
  <div className={`relative flex items-center ${className}`}>
    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#65635D]" />
    <input
      type="search"
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-9 w-full rounded-xl border border-[#E2DFD7] bg-white pl-8 pr-8 text-xs text-[#161618] outline-none transition focus:border-[#D94E28] focus:ring-2 focus:ring-[#D94E28]/15"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 rounded-md p-0.5 text-[#65635D] transition hover:bg-[#EFECE4] hover:text-[#161618]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);
