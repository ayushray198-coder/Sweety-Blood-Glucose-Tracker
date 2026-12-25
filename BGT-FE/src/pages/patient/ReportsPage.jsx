import { useState } from 'react';
import { Activity, CalendarDays, Droplets, Hash, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/feedback/ErrorState.jsx';
import { LoadingState } from '../../components/feedback/LoadingState.jsx';
import { GlucoseTrendChart } from '../../components/charts/GlucoseTrendChart.jsx';
import { getBrowserToday, getTimeSlotLabel, TIME_SLOTS } from '../../features/readings/constants.js';
import { useReport } from '../../features/reports/hooks/useReports.js';

const reportTabs = [
  { id: 'daily', label: 'Daily' },
  { id: 'mtd', label: 'Month-to-date' },
  { id: 'monthly', label: 'Monthly' },
];

function rangeDescription(type, range) {
  if (!range) return '';
  if (type === 'daily') return `Selected day: ${range.from}`;
  if (type === 'mtd') return `Month-to-date: ${range.from} through ${range.to}`;
  return `Previous complete month: ${range.from} through ${range.to}`;
}

export default function ReportsPage() {
  const user = useSelector((state) => state.auth.user);
  const [reportType, setReportType] = useState('daily');
  const [date, setDate] = useState(getBrowserToday());
  const query = useReport(user.id, reportType, date);

  return (
    <div>
      <PageHeader eyebrow="Your personal summary" title="Reports" description="Review the readings you have recorded over a day or month." />
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-xs font-semibold text-slate-600">Report period</p><div className="inline-flex rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Report period">{reportTabs.map((tab) => <button key={tab.id} role="tab" aria-selected={reportType === tab.id} onClick={() => setReportType(tab.id)} className={`min-h-10 rounded-lg px-3 text-sm font-medium transition-colors motion-reduce:transition-none ${reportType === tab.id ? 'bg-white text-teal-900 shadow-sm' : 'text-slate-600 hover:text-slate-950'}`}>{tab.label}</button>)}</div></div><div><label htmlFor="reports-date" className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-600"><CalendarDays className="size-4" />Selected date</label><input id="reports-date" type="date" max={getBrowserToday()} value={date} onChange={(event) => setDate(event.target.value)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100" /></div></div></section>

      {query.isPending ? <div className="mt-5"><LoadingState label="Loading report…" /></div> : query.isError ? <div className="mt-5"><ErrorState error={query.error} onRetry={() => query.refetch()} /></div> : <>
        <p className="mt-4 text-sm text-slate-600" aria-live="polite">{rangeDescription(reportType, query.data.range)}{query.isFetching ? ' · Refreshing…' : ''}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Highest" value={query.data.highest === null ? '—' : `${query.data.highest} mg/dl`} icon={Activity} /><StatCard label="Lowest" value={query.data.lowest === null ? '—' : `${query.data.lowest} mg/dl`} icon={Droplets} /><StatCard label="Average" value={query.data.average === null ? '—' : query.data.average.toFixed(1)} hint="mg/dl" icon={Sparkles} /><StatCard label="Readings" value={query.data.count} icon={Hash} /></div>
        <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_0.8fr]"><section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><GlucoseTrendChart readings={query.data.readings} title={reportType === 'daily' ? 'Daily readings' : reportType === 'mtd' ? 'Month-to-date trend' : 'Previous month trend'} description="Actual recorded values, ordered by date and time slot." /></section><section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
  {reportType === 'daily' ? (
    <>
      <h2 className="font-semibold text-slate-950">Daily slots</h2>
      <p className="mt-1 text-sm text-slate-500">Recorded values and open slots for the selected day.</p>
      <div className="mt-4 divide-y divide-slate-100">
        {TIME_SLOTS.map((slot) => {
          const reading = query.data.readings.find((item) => item.readingDate === date && item.timeSlot === slot.value);
          return (
            <div key={slot.value} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium text-slate-800">{getTimeSlotLabel(slot.value)}</p>
                <p className="mt-0.5 text-xs text-slate-500">{reading ? 'Recorded' : 'No reading'}</p>
              </div>
              <p className="font-mono text-sm font-semibold tabular-nums text-slate-950">
                {reading ? reading.glucoseValue + ' mg/dl' : '—'}
              </p>
            </div>
          );
        })}
      </div>
      {query.data.count === 0 && (
        <div className="mt-3">
          <EmptyState title="No readings available for this day." description="Choose another date or add a reading from your dashboard." />
        </div>
      )}
    </>
  ) : (
    <>
      <h2 className="font-semibold text-slate-950">Period summary</h2>
      <p className="mt-1 text-sm text-slate-500">Recorded readings across the selected report period.</p>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-4">
          <dt className="text-xs font-medium text-slate-500">Readings</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">{query.data.count}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <dt className="text-xs font-medium text-slate-500">Average</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">
            {query.data.average === null ? '—' : query.data.average.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-slate-500">mg/dl</span>
          </dd>
        </div>
      </dl>
      {query.data.count === 0 && (
        <div className="mt-4">
          <EmptyState title="No readings available for this period." description="Choose another date or add a reading from your dashboard." />
        </div>
      )}
    </>
  )}
</section></div>
      </>}
    </div>
  );
}
