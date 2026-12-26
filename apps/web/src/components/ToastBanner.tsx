import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'welcome' | 'error';
  title: string;
  subtitle?: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(onDismiss, 5500);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.kind === 'error';
  const isWelcome = toast.kind === 'welcome';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm animate-fade-up"
    >
      <div
        className={`studio-panel flex items-start gap-3 rounded-2xl p-4 shadow-xl ${
          isError
            ? 'border-rose-300 bg-rose-50/95 text-rose-900'
            : isWelcome
              ? 'border-[#1F6E58]/40 bg-white'
              : 'border-[#E2DFD7] bg-white'
        }`}
      >
        <div className="mt-0.5 shrink-0">
          {isError ? (
            <AlertCircle className="h-5 w-5 text-rose-600" />
          ) : isWelcome ? (
            <Sparkles className="h-5 w-5 text-[#D94E28]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-[#1F6E58]" />
          )}
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <div className="font-semibold text-[#161618]">{toast.title}</div>
          {toast.subtitle && <p className="mt-0.5 text-[#65635D]">{toast.subtitle}</p>}
        </div>
        <button
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-[#65635D] hover:bg-[#EFECE4]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
