import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/feedback/ErrorState.jsx';
import { LoadingState } from '../../components/feedback/LoadingState.jsx';
import { ReadingFormDialog } from '../../components/forms/ReadingFormDialog.jsx';
import { ConfirmDialog } from '../../components/forms/ConfirmDialog.jsx';
import { useReadingMutations, useReadings } from '../../features/readings/hooks/useReadings.js';
import { formatReadingDate, getBrowserToday, getTimeSlotLabel, TIME_SLOTS } from '../../features/readings/constants.js';
import { useToast } from '../../hooks/useToast.js';

export default function ReadingsPage() {
  const user = useSelector((state) => state.auth.user);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();
  const filters = { page, limit: 20, ...(from ? { from } : {}), ...(to ? { to } : {}), ...(timeSlot ? { timeSlot } : {}) };
  const query = useReadings(user.id, filters);
  const mutations = useReadingMutations(user.id);
  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination;

  function resetFilters() {
    setFrom(''); setTo(''); setTimeSlot(''); setPage(1);
  }

  async function confirmDelete() {
    if (!deleteTarget || mutations.remove.isPending) return;
    try {
      await mutations.remove.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) setPage((currentPage) => currentPage - 1);
      toast('Reading deleted.');
    } catch (error) {
      toast(error.response?.data?.message ?? 'Could not delete this reading.', 'error');
    }
  }

  if (query.isPending) return <LoadingState label="Loading your reading history…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  const actions = (reading) => <div className="flex items-center gap-1"><button onClick={() => { setEditing(reading); setFormOpen(true); }} className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-teal-50 hover:text-teal-900 focus-visible:outline-2 focus-visible:outline-teal-700" aria-label={`Edit ${getTimeSlotLabel(reading.timeSlot)} reading on ${reading.readingDate}`}><Pencil className="size-4" /></button><button onClick={() => setDeleteTarget(reading)} className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-700" aria-label={`Delete ${getTimeSlotLabel(reading.timeSlot)} reading on ${reading.readingDate}`}><Trash2 className="size-4" /></button></div>;

  return (
    <div>
      <PageHeader eyebrow="Personal history" title="Reading history" description="Review and manage the readings you have recorded." action={<button onClick={() => { setEditing(null); setFormOpen(true); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900"><Plus className="size-4" />Add reading</button>} />
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto] lg:items-end"><div><label htmlFor="filter-from" className="mb-1 block text-xs font-semibold text-slate-600">Start date</label><input id="filter-from" type="date" max={getBrowserToday()} value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} className="min-h-10 w-full rounded-lg border border-slate-300 px-2 text-sm" /></div><div><label htmlFor="filter-to" className="mb-1 block text-xs font-semibold text-slate-600">End date</label><input id="filter-to" type="date" max={getBrowserToday()} value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="min-h-10 w-full rounded-lg border border-slate-300 px-2 text-sm" /></div><div><label htmlFor="filter-slot" className="mb-1 block text-xs font-semibold text-slate-600">Time slot</label><select id="filter-slot" value={timeSlot} onChange={(event) => { setTimeSlot(event.target.value); setPage(1); }} className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"><option value="">All time slots</option>{TIME_SLOTS.map((slot) => <option key={slot.value} value={slot.value}>{slot.label}</option>)}</select></div><button onClick={resetFilters} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Clear filters</button><p className="text-xs text-slate-500 lg:pb-2">{pagination?.total ?? 0} total</p></div>{query.isFetching && <p className="mt-2 text-xs text-slate-500" role="status">Updating results…</p>}</section>

      {!items.length ? <EmptyState title="No readings found" description="Try clearing a filter or add a reading to your history." action={<button onClick={() => { setEditing(null); setFormOpen(true); }} className="min-h-10 rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white">Add a reading</button>} /> : <>
        <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white sm:block"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-semibold">Date</th><th className="px-5 py-3 font-semibold">Time slot</th><th className="px-5 py-3 font-semibold">Glucose value</th><th className="px-5 py-3 font-semibold">Last updated</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((reading) => <tr key={reading.id} className="hover:bg-slate-50/60"><td className="px-5 py-3 text-sm text-slate-800">{formatReadingDate(reading.readingDate)}</td><td className="px-5 py-3 text-sm text-slate-700">{getTimeSlotLabel(reading.timeSlot)}</td><td className="px-5 py-3 font-mono text-sm font-semibold tabular-nums text-slate-950">{reading.glucoseValue} mg/dl</td><td className="px-5 py-3 text-sm text-slate-500">{new Date(reading.updatedAt).toLocaleString()}</td><td className="px-5 py-2"><div className="flex justify-end">{actions(reading)}</div></td></tr>)}</tbody></table></div>
        <div className="space-y-2 sm:hidden">{items.map((reading) => <article key={reading.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{getTimeSlotLabel(reading.timeSlot)}</p><p className="mt-1 text-xs text-slate-500">{formatReadingDate(reading.readingDate)}</p><p className="mt-2 font-mono text-base font-semibold tabular-nums text-slate-950">{reading.glucoseValue} mg/dl</p></div>{actions(reading)}</article>)}</div>
      </>}

      {pagination && pagination.totalPages > 1 && <nav className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3" aria-label="Reading pages"><p className="text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</p><div className="flex gap-2"><button disabled={!pagination.hasPreviousPage} onClick={() => setPage((value) => value - 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40">Previous</button><button disabled={!pagination.hasNextPage} onClick={() => setPage((value) => value + 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40">Next</button></div></nav>}
      <ReadingFormDialog open={formOpen} onClose={(saved) => { setFormOpen(false); setEditing(null); if (saved) toast('Reading saved.'); }} userId={user.id} initialReading={editing} initialDate={getBrowserToday()} />
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete this reading?" description={deleteTarget ? `${getTimeSlotLabel(deleteTarget.timeSlot)} on ${formatReadingDate(deleteTarget.readingDate)} · ${deleteTarget.glucoseValue} mg/dl. This action cannot be undone.` : ''} confirmLabel="Delete reading" pending={mutations.remove.isPending} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
    </div>
  );
}
