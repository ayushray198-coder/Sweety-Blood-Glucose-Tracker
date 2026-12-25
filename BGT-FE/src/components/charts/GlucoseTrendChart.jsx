import { ResponsiveContainer, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../common/EmptyState.jsx';
import { formatReadingDate, getTimeSlotLabel, TIME_SLOTS } from '../../features/readings/constants.js';

function ChartTooltip({ active, payload }) {
  const reading = payload?.[0]?.payload;
  if (!active || !reading) return null;
  return <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-lg"><p className="text-xs text-slate-500">{formatReadingDate(reading.readingDate)} · {getTimeSlotLabel(reading.timeSlot)}</p><p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-950">{reading.glucoseValue} mg/dl</p></div>;
}

export function GlucoseTrendChart({ readings = [], title = 'Reading trend', description }) {
  if (!readings.length) return <div><div className="mb-4"><h2 className="font-semibold text-slate-950">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div><EmptyState title="No readings available for this period." description="When readings are recorded, they will appear here." /></div>;
  const slotOrder = new Map(TIME_SLOTS.map((slot, index) => [slot.value, index]));
  const data = [...readings]
    .sort((a, b) => a.readingDate.localeCompare(b.readingDate) || slotOrder.get(a.timeSlot) - slotOrder.get(b.timeSlot))
    .map((reading) => ({ ...reading, label: `${formatReadingDate(reading.readingDate, { month: 'short', day: 'numeric' })} · ${getTimeSlotLabel(reading.timeSlot)}` }));
  return <section aria-label={title}><div className="mb-4"><h2 className="font-semibold text-slate-950">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div><div className="h-64 w-full min-w-0 sm:h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 10, right: 12, bottom: 12, left: -16 }}><CartesianGrid stroke="#E2E8F0" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#CBD5E1' }} interval="preserveStartEnd" minTickGap={24} /><YAxis tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} width={44} /><Tooltip content={<ChartTooltip />} /><Line type="monotone" dataKey="glucoseValue" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3, fill: '#0F766E', strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false} /></LineChart></ResponsiveContainer></div><p className="mt-2 text-xs text-slate-500">Recorded glucose values in mg/dl. Informational, not diagnostic.</p></section>;
}
