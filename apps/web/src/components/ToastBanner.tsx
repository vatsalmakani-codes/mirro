import React, { useEffect } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Sparkles, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'welcome' | 'error' | 'warning' | 'info';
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

  const styles: Record<ToastMessage['kind'], string> = {
    error: 'border-rose-300 bg-rose-50/95 text-rose-900',
    warning: 'border-amber-300 bg-amber-50/95 text-amber-900',
    info: 'border-sky-300 bg-sky-50/95 text-sky-900',
    welcome: 'border-[#0D9488]/40 bg-white',
    success: 'border-[#E2E8F0] bg-white',
  };

  const icon = {
    error: <AlertCircle className="h-5 w-5 text-rose-600" />,
    warning: <AlertTriangle className="h-5 w-5 text-amber-600" />,
    info: <Info className="h-5 w-5 text-sky-600" />,
    welcome: <Sparkles className="h-5 w-5 text-[#4F46E5]" />,
    success: <CheckCircle2 className="h-5 w-5 text-[#0D9488]" />,
  }[toast.kind];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm animate-pop-in"
    >
      <div className={`studio-panel relative overflow-hidden rounded-2xl p-4 shadow-xl ${styles[toast.kind]}`}>
        <div className="flex items-start gap-3">
          <div className="mt-0.5 shrink-0">{icon}</div>
          <div className="min-w-0 flex-1 text-xs">
            <div className="font-semibold text-[#0F172A]">{toast.title}</div>
            {toast.subtitle && <p className="mt-0.5 text-[#475569]">{toast.subtitle}</p>}
          </div>
          <button
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-[#475569] transition hover:bg-[#F1F5F9]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-black/5">
          <div key={toast.id} className="animate-toast-drain h-full bg-[#4F46E5]/70" />
        </div>
      </div>
    </div>
  );
};
