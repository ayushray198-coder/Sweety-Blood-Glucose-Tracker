import { useState } from 'react';
import { Activity, CalendarDays, ChartNoAxesCombined, Droplets, Sparkles, Users } from 'lucide-react';
import { useSelector } from 'react-redux';
import { PageHeader } from '../../components/common/PageHeader.jsx';
import { StatCard } from '../../components/common/StatCard.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { ErrorState } from '../../components/feedback/ErrorState.jsx';
import { LoadingState } from '../../components/feedback/LoadingState.jsx';
import { GlucoseTrendChart } from '../../components/charts/GlucoseTrendChart.jsx';
import { useDoctorPatients, useDoctorReport } from '../../features/doctor/hooks/useDoctorReports.js';
import { AddPatientForm } from '../../components/doctor/AddPatientForm.jsx';
import { formatReadingDate, getBrowserToday } from '../../features/readings/constants.js';

const reportTabs = [{ id: 'daily', label: 'Daily' }, { id: 'mtd', label: 'Month-to-date' }, { id: 'monthly', label: 'Monthly' }];

export default function DoctorDashboardPage() {
  const doctor = useSelector((state) => state.auth.user);
  const patientsQuery = useDoctorPatients(doctor.id);
  const [patientId, setPatientId] = useState('');
  const [type, setType] = useState('daily');
  const [date, setDate] = useState(getBrowserToday());
  const selectedPatientId = patientId || patientsQuery.data?.[0]?.id || '';
  const reportQuery = useDoctorReport(doctor.id, selectedPatientId, type, date);

  if (patientsQuery.isPending) return <LoadingState label="Loading assigned patients…" />;
  if (patientsQuery.isError) return <ErrorState error={patientsQuery.error} onRetry={() => patientsQuery.refetch()} />;
  const patients = patientsQuery.data;
  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);

  return (
    <div>
      <AddPatientForm doctorId={doctor.id} />
      <PageHeader eyebrow="Assigned patient access" title={`Welcome, ${doctor.name.replace(/^Dr\.?\s+/i, '').split(' ')[0]}.`} description="View reports for patients assigned to your account. This view is read-only." />
      {!patients.length ? <EmptyState title="No patients are assigned yet" description="A patient can share a one-time invitation code to connect their account." /> : <>
        <section className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(13rem,0.6fr)]"><div className="rounded-2xl border border-slate-200 bg-white p-4"><label htmlFor="doctor-patient" className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-600"><Users className="size-4" />Assigned patient</label><select id="doctor-patient" value={selectedPatientId} onChange={(event) => setPatientId(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100">{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></div><div className="rounded-2xl border border-slate-200 bg-white p-4"><label htmlFor="doctor-date" className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-600"><CalendarDays className="size-4" />Selected date</label><input id="doctor-date" type="date" max={getBrowserToday()} value={date} onChange={(event) => setDate(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" /></div></section>
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap gap-2" role="tablist" aria-label="Patient report period">{reportTabs.map((tab) => <button key={tab.id} role="tab" aria-selected={type === tab.id} onClick={() => setType(tab.id)} className={`min-h-10 rounded-lg px-3 text-sm font-medium ${type === tab.id ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{tab.label}</button>)}</div></section>
        {reportQuery.isPending ? <div className="mt-4"><LoadingState label="Loading assigned patient report…" /></div> : reportQuery.isError ? <div className="mt-4"><ErrorState error={reportQuery.error} onRetry={() => reportQuery.refetch()} /></div> : <>
          <p className="mt-4 text-sm text-slate-600">{selectedPatient?.name} · {reportQuery.data.range.from} through {reportQuery.data.range.to}{reportQuery.isFetching ? ' · Refreshing…' : ''}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Highest" value={reportQuery.data.highest === null ? '—' : `${reportQuery.data.highest} mg/dl`} icon={Activity} /><StatCard label="Lowest" value={reportQuery.data.lowest === null ? '—' : `${reportQuery.data.lowest} mg/dl`} icon={Droplets} /><StatCard label="Average" value={reportQuery.data.average === null ? '—' : reportQuery.data.average.toFixed(1)} hint="mg/dl" icon={Sparkles} /><StatCard label="Readings" value={reportQuery.data.count} icon={ChartNoAxesCombined} /></div>
          <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"><GlucoseTrendChart readings={reportQuery.data.readings} title={`${selectedPatient?.name ?? 'Patient'} · ${type === 'daily' ? formatReadingDate(date) : type === 'mtd' ? 'Month-to-date trend' : 'Previous complete month'}`} description="Actual recorded values. This view is read-only and informational." /></section>
        </>}
      </>}
    </div>
  );
}
