import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useRedeemPatientInvitation } from '../../features/doctor/hooks/useDoctorReports.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export function AddPatientForm({ doctorId }) {
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const mutation = useRedeemPatientInvitation(doctorId);

  async function submit(event) {
    event.preventDefault();
    setNotice('');
    setFormError('');
    try {
      const patient = await mutation.mutateAsync(code.trim().toUpperCase());
      setCode('');
      setNotice(`${patient.name} was added to your assigned patients.`);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not add this patient. Check the invitation code and try again.'));
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="add-patient-heading">
      <h2 id="add-patient-heading" className="font-semibold text-slate-950">Add Patient</h2>
      <p className="mt-1 text-sm text-slate-600">Enter a one-time invitation code shared by a patient.</p>
      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={submit}>
        <label className="sr-only" htmlFor="patient-invitation-code">Patient invitation code</label>
        <input id="patient-invitation-code" required minLength={20} maxLength={32} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} autoComplete="off" placeholder="Paste invitation code" aria-invalid={Boolean(formError)} aria-describedby={formError ? 'patient-invitation-error' : undefined} className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 font-mono text-sm tracking-wide outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
        <button type="submit" disabled={mutation.isPending || code.trim().length < 20} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">
          <UserPlus className="size-4" aria-hidden="true" />
          {mutation.isPending ? 'Adding…' : 'Add patient'}
        </button>
      </form>
      {formError && <p id="patient-invitation-error" role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">{notice}</p>}
    </section>
  );
}
