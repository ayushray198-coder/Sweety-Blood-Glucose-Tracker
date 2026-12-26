import { useState } from 'react';
import { Info, Link2, UserRoundX } from 'lucide-react';
import { ConfirmDialog } from '../forms/ConfirmDialog.jsx';
import { EmptyState } from '../common/EmptyState.jsx';
import { ErrorState } from '../feedback/ErrorState.jsx';
import { LoadingState } from '../feedback/LoadingState.jsx';
import {
  useCreateDoctorInvitation,
  useMyDoctors,
  useRevokeDoctorAccess,
} from '../../features/doctor/hooks/useDoctorReports.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export function MyDoctorsCard({ patientId }) {
  const doctorsQuery = useMyDoctors(patientId);
  const invitationMutation = useCreateDoctorInvitation();
  const revokeMutation = useRevokeDoctorAccess(patientId);
  const [invitation, setInvitation] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  async function createInvitation() {
    setFormError('');
    setNotice('');
    try {
      setInvitation(await invitationMutation.mutateAsync());
      setNotice('Share this code with your doctor. It can be used once and expires soon.');
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not create an invitation. Please try again.'));
    }
  }

  async function confirmRevoke() {
    if (!selectedDoctor) return;
    setFormError('');
    try {
      await revokeMutation.mutateAsync(selectedDoctor.id);
      setSelectedDoctor(null);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Could not revoke doctor access. Please try again.'));
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6" aria-labelledby="my-doctors-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="my-doctors-heading" className="text-lg font-semibold text-slate-950">My Doctors</h2>
          <p className="mt-1 text-sm text-slate-600">You control which doctors can view your reports.</p>
        </div>
        <button type="button" onClick={createInvitation} disabled={invitationMutation.isPending} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-3 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">
          <Link2 className="size-4" aria-hidden="true" />
          {invitationMutation.isPending ? 'Creating code…' : 'Invite a doctor'}
        </button>
      </div>

      {formError && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</p>}
      {notice && invitation && <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4" role="status">
        <p className="text-sm font-medium text-teal-950">{notice}</p>
        <p className="mt-2 break-all rounded-lg bg-white px-3 py-2 font-mono text-lg font-semibold tracking-wider text-slate-950">{invitation.code}</p>
        <p className="mt-2 text-xs text-teal-900">Expires {new Date(invitation.expiresAt).toLocaleString()} · This code is shown only once.</p>
      </div>}

      {doctorsQuery.isPending ? <div className="mt-4"><LoadingState label="Loading your doctors…" /></div> : doctorsQuery.isError ? <div className="mt-4"><ErrorState error={doctorsQuery.error} onRetry={() => doctorsQuery.refetch()} /></div> : doctorsQuery.data.length === 0 ? <div className="mt-4"><EmptyState title="No doctors connected" description="Create an invitation code and share it with a doctor to give them read-only access to your reports." /></div> : <ul className="mt-4 divide-y divide-slate-100">{doctorsQuery.data.map((doctor) => <li key={doctor.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{doctor.name}</p>
          <p className="mt-1 text-sm text-slate-600">{doctor.specialization ?? 'Doctor'}{doctor.medicalRegistrationNumber ? ` · Registration ${doctor.medicalRegistrationNumber}` : ''}</p>
          {doctor.selfReported && <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500"><Info className="size-3.5" aria-hidden="true" />Details are self-reported, not verified by Sweety.</p>}
        </div>
        <button type="button" onClick={() => setSelectedDoctor(doctor)} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
          <UserRoundX className="size-4" aria-hidden="true" />Revoke access
        </button>
      </li>)}</ul>}

      <ConfirmDialog
        open={Boolean(selectedDoctor)}
        title="Revoke doctor access?"
        description={selectedDoctor ? `${selectedDoctor.name} will no longer be able to view your reports.` : ''}
        confirmLabel="Revoke access"
        pending={revokeMutation.isPending}
        onConfirm={confirmRevoke}
        onClose={() => setSelectedDoctor(null)}
      />
    </section>
  );
}
