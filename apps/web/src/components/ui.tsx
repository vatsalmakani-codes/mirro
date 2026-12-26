import React from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';

export const SplashScreen: React.FC<{ message?: string }> = ({
  message = 'Ideas become better together.',
}) => (
  <div className="flex h-screen w-screen flex-col items-center justify-center gap-6 bg-[#F4F5FF] p-6">
    <div className="animate-pop-in flex flex-col items-center gap-4 text-center">
      <div className="relative flex items-center justify-center">
        <span className="absolute h-20 w-20 rounded-2xl bg-[#5146C8]/15 animate-ping" />
        <MindoraLogo size="lg" animated />
      </div>
      <div className="h-1.5 w-56 overflow-hidden rounded-full bg-[#E5E7F2]">
        <div className="animate-splash-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-[#5146C8] via-[#8585F5] to-[#C7C9FF]" />
      </div>
      <div className="space-y-0.5">
        <p className="text-xs font-semibold tracking-wide text-[#17182D]">{message}</p>
        <p className="text-[11px] font-medium text-[#777A91]">Think. Visualize. Collaborate.</p>
      </div>
    </div>
  </div>
);

export const MindoraLoader: React.FC<{ label?: string; className?: string }> = ({
  label = 'Loading workspace...',
  className = '',
}) => (
  <div className={`inline-flex items-center gap-2 text-xs font-medium text-[#777A91] ${className}`}>
    <Loader2 className="h-4 w-4 animate-spin text-[#5146C8]" />
    <span>{label}</span>
  </div>
);

export const CardSkeletonGrid: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="h-32 animate-pulse rounded-[14px] border border-[#E5E7F2] bg-white p-4"
      >
        <div className="h-4 w-2/3 rounded-md bg-[#E8E9FF]" />
        <div className="mt-3 h-3 w-1/2 rounded-md bg-[#F4F5FF]" />
        <div className="mt-6 h-7 w-24 rounded-[10px] bg-[#F4F5FF]" />
      </div>
    ))}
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
    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#777A91]" />
    <input
      type="search"
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-10 w-full rounded-[10px] border border-[#E5E7F2] bg-white pl-8 pr-8 text-xs text-[#17182D] outline-none transition focus:border-[#5146C8] focus:ring-2 focus:ring-[#5146C8]/15"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 rounded-md p-0.5 text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);
