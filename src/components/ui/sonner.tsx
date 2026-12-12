import React, { createContext, useContext, useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextType {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

let globalToastHandler: ((toast: Omit<ToastItem, 'id'>) => void) | null = null;

export const toast = {
  success: (title: string, options?: { description?: string }) => {
    globalToastHandler?.({ type: 'success', title, description: options?.description });
  },
  error: (title: string, options?: { description?: string }) => {
    globalToastHandler?.({ type: 'error', title, description: options?.description });
  },
  info: (title: string, options?: { description?: string }) => {
    globalToastHandler?.({ type: 'info', title, description: options?.description });
  },
  warning: (title: string, options?: { description?: string }) => {
    globalToastHandler?.({ type: 'warning', title, description: options?.description });
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    globalToastHandler = (t) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { ...t, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    };
    return () => {
      globalToastHandler = null;
    };
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToast = (t: Omit<ToastItem, 'id'>) => {
    globalToastHandler?.(t);
  };

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function Toaster({
  richColors: _richColors,
  position = 'top-right',
}: {
  richColors?: boolean;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}) {
  const context = useContext(ToastContext);
  const toasts = context?.toasts || [];
  const removeToast = context?.removeToast || (() => {});

  const posClasses = {
    'top-right': 'top-4 right-4 items-end',
    'top-left': 'top-4 left-4 items-start',
    'bottom-right': 'bottom-4 right-4 items-end',
    'bottom-left': 'bottom-4 left-4 items-start',
  }[position];

  if (!toasts.length) return null;

  return (
    <div className={`fixed z-50 pointer-events-none flex flex-col gap-2 p-4 ${posClasses}`}>
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-3 w-84 p-4 rounded-xl shadow-lg border backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2 ${
            t.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-700/60 text-emerald-100'
              : t.type === 'error'
              ? 'bg-rose-950/90 border-rose-700/60 text-rose-100'
              : t.type === 'warning'
              ? 'bg-amber-950/90 border-amber-700/60 text-amber-100'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-100'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            {t.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400" />}
            {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-400" />}
            {t.type === 'info' && <Info className="w-5 h-5 text-blue-400" />}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold leading-tight">{t.title}</h4>
            {t.description && <p className="text-xs mt-1 text-slate-300 leading-snug">{t.description}</p>}
          </div>
          <button
            onClick={() => removeToast(t.id)}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
