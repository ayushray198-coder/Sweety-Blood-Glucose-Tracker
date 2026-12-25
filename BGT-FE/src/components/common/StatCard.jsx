export function StatCard({ label, value, icon: Icon, hint }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {Icon && <span className="rounded-xl bg-teal-50 p-2 text-teal-800"><Icon className="size-5" aria-hidden="true" /></span>}
      </div>
      <p className="mt-4 font-mono text-3xl font-semibold tabular-nums tracking-tight text-slate-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </article>
  );
}
