import { useMemo, useState } from 'react';
import { Activity, ArrowRight, CalendarDays, Droplets, Plus, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/feedback/ErrorState.jsx';
import { LoadingState } from '../../components/feedback/LoadingState.jsx';
import { GlucoseTrendChart } from '../../components/charts/GlucoseTrendChart.jsx';
import { ReadingFormDialog } from '../../components/forms/ReadingFormDialog.jsx';
import { MyDoctorsCard } from '../../components/doctor/MyDoctorsCard.jsx';
import { getBrowserToday, getTimeSlotLabel, formatReadingDate, TIME_SLOTS } from '../../features/readings/constants.js';
import { useDashboardData } from '../../features/dashboard/hooks/useDashboardData.js';
import { useToast } from '../../hooks/useToast.js';

function displayAverage(value) {
  return value === null || value === undefined ? '—' : Number(value).toFixed(1);
}

export default function DashboardPage() {
  const user = useSelector((state) => state.auth.user);
  const [selectedDate, setSelectedDate] = useState(getBrowserToday());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(undefined);
  const toast = useToast();
  const { dailyReport: reportQuery, recentReadings: recentQuery } = useDashboardData(user.id, selectedDate);
  const report = reportQuery.data;
  const bySlot = useMemo(() => new Map((report?.readings ?? []).map((reading) => [reading.timeSlot, reading])), [report?.readings]);
  const recordedCount = report?.count ?? 0;

  function openCreate(timeSlot) {
    setSelectedSlot(timeSlot);
    setDialogOpen(true);
  }

  if (reportQuery.isPending || recentQuery.isPending) return <LoadingState label="Loading your daily tracker…" />;
  if (reportQuery.isError) return <ErrorState error={reportQuery.error} onRetry={() => reportQuery.refetch()} />;

  return (
    <div>
      <PageHeader eyebrow="Your overview" title={`Good to see you, ${user.name.split(' ')[0]}.`} description="A steady view of the readings you have recorded." action={<button onClick={() => openCreate(undefined)} disabled={recordedCount >= 4} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"><Plus className="size-4" />Add reading</button>} />
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"><label htmlFor="dashboard-date" className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><CalendarDays className="size-4 text-teal-800" />Selected date</label><input id="dashboard-date" type="date" max={getBrowserToday()} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100" /><span className="ml-auto text-xs text-slate-500">{reportQuery.isFetching ? 'Refreshing…' : `${recordedCount} of 4 readings`}</span></div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Daily reading summary"><StatCard label="Highest" value={report.highest === null ? '—' : `${report.highest} mg/dl`} icon={Activity} /><StatCard label="Lowest" value={report.lowest === null ? '—' : `${report.lowest} mg/dl`} icon={Droplets} /><StatCard label="Average" value={displayAverage(report.average)} hint="mg/dl" icon={Sparkles} /><StatCard label="Total readings" value={`${recordedCount} / 4`} icon={CalendarDays} /></section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-950">Daily reading tracker</h2><p className="mt-1 text-sm text-slate-500">{formatReadingDate(selectedDate)} · {recordedCount} of 4 slots recorded</p></div><div className="h-2 w-32 overflow-hidden rounded-full bg-slate-100" aria-label={`${recordedCount} of 4 readings recorded`}><div className="h-full rounded-full bg-teal-700 transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${recordedCount * 25}%` }} /></div></div><div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{TIME_SLOTS.map((slot) => { const reading = bySlot.get(slot.value); return <article key={slot.value} className={`rounded-2xl border p-4 ${reading ? 'border-teal-100 bg-[#E7F5EF]/60' : 'border-slate-200 bg-slate-50/60'}`}><p className="text-sm font-medium text-slate-700">{slot.label}</p>{reading ? <><p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-950">{reading.glucoseValue} <span className="font-sans text-xs font-medium text-slate-500">mg/dl</span></p><button onClick={() => { setSelectedSlot(slot.value); setDialogOpen(true); }} className="mt-3 min-h-9 text-sm font-semibold text-teal-800 underline underline-offset-4">Edit reading</button></> : <><p className="mt-3 text-sm text-slate-500">No reading recorded</p><button onClick={() => openCreate(slot.value)} disabled={recordedCount >= 4} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950 disabled:cursor-not-allowed disabled:text-slate-400"><Plus className="size-4" />Add reading</button></>}</article>; })}</div>{recordedCount >= 4 && <p className="mt-3 text-sm text-slate-600">All four slots are filled for this date. You can still edit an existing reading.</p>}</section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]"><section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><GlucoseTrendChart readings={report.readings} title="Readings for this date" description="Only readings recorded for the selected day are shown." /></section><section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-slate-950">Recent readings</h2><p className="mt-1 text-sm text-slate-500">Your latest entries</p></div><Link to="/readings" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-teal-800 hover:text-teal-950">View all <ArrowRight className="size-4" /></Link></div>{recentQuery.isError ? <div className="mt-4"><ErrorState error={recentQuery.error} onRetry={() => recentQuery.refetch()} /></div> : recentQuery.data?.items.length ? <ul className="mt-4 divide-y divide-slate-100">{recentQuery.data.items.map((reading) => <li key={reading.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium text-slate-800">{getTimeSlotLabel(reading.timeSlot)}</p><p className="mt-1 text-xs text-slate-500">{formatReadingDate(reading.readingDate)}</p></div><p className="font-mono text-sm font-semibold tabular-nums text-slate-950">{reading.glucoseValue} <span className="font-sans text-xs font-medium text-slate-500">mg/dl</span></p></li>)}</ul> : <div className="mt-4"><EmptyState title="No readings recorded yet" description="Add a reading to begin your personal history." /></div>}</section></div>
      <MyDoctorsCard patientId={user.id} />
      <ReadingFormDialog open={dialogOpen} onClose={(saved) => { setDialogOpen(false); setSelectedSlot(undefined); if (saved) toast('Reading saved.'); }} userId={user.id} initialDate={selectedDate} initialTimeSlot={selectedSlot} initialReading={selectedSlot ? bySlot.get(selectedSlot) ?? null : null} occupiedSlots={[...bySlot.keys()]} />
    </div>
  );
}
