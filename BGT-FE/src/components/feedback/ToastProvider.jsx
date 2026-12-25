import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, X } from 'lucide-react';
import { ToastContext } from './toastContext.js';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((items) => items.filter((item) => item.id !== id)), []);
  const toast = useCallback((message, kind = 'success') => {
    const id = crypto.randomUUID();
    setToasts((items) => [...items, { id, message, kind }]);
  }, []);

  useEffect(() => {
    const timers = toasts.map((item) => window.setTimeout(() => dismiss(item.id), 3500));
    return () => timers.forEach(window.clearTimeout);
  }, [dismiss, toasts]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
            {item.kind === 'success' ? <CheckCircle2 className="mt-0.5 size-5 text-teal-700" aria-hidden="true" /> : <CircleAlert className="mt-0.5 size-5 text-red-600" aria-hidden="true" />}
            <p className="flex-1 text-sm text-slate-800">{item.message}</p>
            <button className="rounded p-1 text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700" onClick={() => dismiss(item.id)} aria-label="Dismiss notification"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
