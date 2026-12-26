import React from 'react';
import { Search, X } from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';

export const SplashScreen: React.FC<{ message?: string }> = ({
  message = 'Preparing your Mindora studio...',
}) => (
  <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-[#F8FAFC] p-6">
    <div className="animate-pop-in flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center">
        <span className="absolute h-16 w-16 rounded-2xl bg-indigo-500/20 animate-ping" />
        <MindoraLogo size="lg" animated />
      </div>
      <div className="h-1.5 w-52 overflow-hidden rounded-full bg-slate-200">
        <div className="animate-splash-sweep h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-teal-500" />
      </div>
      <p className="font-mono-tech text-[11px] font-medium tracking-wide text-slate-500">{message}</p>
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
    <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
    <input
      type="search"
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-8 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);
