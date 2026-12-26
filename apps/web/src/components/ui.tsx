import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface MindoraSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function MindoraSelect<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
  size = 'md',
}: MindoraSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) ?? options[0];
  const heightCls = size === 'sm' ? 'h-8 px-2.5 text-[11px]' : 'h-10 px-3 text-xs';

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#E5E7F2] bg-white font-medium text-[#17182D] outline-none transition hover:border-[#5146C8]/60 focus:border-[#5146C8] focus:ring-2 focus:ring-[#5146C8]/15 ${heightCls}`}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#777A91] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div
          role="listbox"
          className="studio-panel absolute left-0 right-0 top-[calc(100%+4px)] z-50 min-w-[140px] rounded-[10px] p-1 animate-pop-in"
        >
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={opt.value === value}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium transition ${
                opt.value === value
                  ? 'bg-[#E8E9FF] text-[#5146C8]'
                  : 'text-[#17182D] hover:bg-[#F4F5FF]'
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {opt.value === value && <Check className="h-3.5 w-3.5 shrink-0 text-[#5146C8]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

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
