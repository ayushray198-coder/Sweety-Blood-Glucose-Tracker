import { RotateCw } from 'lucide-react';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export function ErrorState({ error, onRetry, title = 'We could not load this yet' }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-5" role="alert">
      <h2 className="font-semibold text-red-900">{title}</h2>
      <p className="mt-1 text-sm text-red-800">{getApiErrorMessage(error)}</p>
      {onRetry && <button onClick={onRetry} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-300 px-3 text-sm font-medium text-red-900 hover:bg-red-100"><RotateCw className="size-4" /> Try again</button>}
    </div>
  );
}
