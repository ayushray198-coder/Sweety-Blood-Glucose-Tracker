export function LoadingState({ label = 'Loading…' }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600" role="status">{label}</div>;
}
