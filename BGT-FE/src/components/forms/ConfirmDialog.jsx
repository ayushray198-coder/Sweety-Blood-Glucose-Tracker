import { useEffect, useRef } from 'react';

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', pending = false, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    return () => {
      if (dialog?.open && typeof dialog.close === 'function') dialog.close();
      else dialog?.removeAttribute('open');
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [open]);

  return <dialog ref={dialogRef} onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }} aria-labelledby="confirm-dialog-title" className="w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/35"><div className="p-5 sm:p-6"><h2 id="confirm-dialog-title" className="text-lg font-semibold text-slate-950">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p><div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} disabled={pending} className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button><button type="button" onClick={onConfirm} disabled={pending} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60">{pending ? 'Deleting…' : confirmLabel}</button></div></div></dialog>;
}
