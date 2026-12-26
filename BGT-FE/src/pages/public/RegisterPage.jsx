import { useEffect, useState } from 'react';
import { Eye, EyeOff, HeartPulse, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import {
  requestSignupOtp,
  resendSignupOtp,
  verifySignupOtp,
} from '../../features/auth/api/authApi.js';
import { sessionRestored } from '../../features/auth/authSlice.js';
import { sessionQueryKey } from '../../features/auth/hooks/useSession.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export default function RegisterPage() {
  const [form, setForm] = useState({
    role: 'PATIENT',
    name: '',
    email: '',
    medicalRegistrationNumber: '',
    specialization: '',
    password: '',
    confirmPassword: '',
  });
  const [mode, setMode] = useState('details');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [resendWait, setResendWait] = useState(0);
  const [otpExpiresInMinutes, setOtpExpiresInMinutes] = useState(10);
  const [notice, setNotice] = useState('');
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const requestMutation = useMutation({
    mutationFn: requestSignupOtp,
    onSuccess: (result) => {
      setMode('otp');
      setOtp('');
      setResendWait(result.resendAvailableInSeconds || 60);
      setOtpExpiresInMinutes(result.expiresInMinutes || 10);
      setNotice(`Enter the 6-digit code sent to ${result.email}.`);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: verifySignupOtp,
    onSuccess: ({ user }) => {
      dispatch(sessionRestored(user));
      queryClient.setQueryData(sessionQueryKey, { user });
      navigate(user.role === 'DOCTOR' ? '/doctor' : '/dashboard', { replace: true });
    },
  });

  const resendMutation = useMutation({
    mutationFn: resendSignupOtp,
    onSuccess: (result) => {
      setResendWait(result.resendAvailableInSeconds || 60);
      setOtpExpiresInMinutes(result.expiresInMinutes || 10);
      setNotice('If a signup is pending for this email, a new code is on its way.');
    },
  });

  useEffect(() => {
    if (resendWait <= 0) return undefined;
    const timer = window.setTimeout(() => setResendWait((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendWait]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
  }

  async function submitDetails(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const errors = {};
    if (form.name.trim().length < 2) errors.name = 'Enter your name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.';
    if (form.password.length < 8) errors.password = 'Use at least 8 characters.';
    else if (new TextEncoder().encode(form.password).length > 72) errors.password = 'Password must not exceed 72 UTF-8 bytes.';
    if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match.';
    if (form.role === 'DOCTOR') {
      if (form.medicalRegistrationNumber.trim().length < 3) errors.medicalRegistrationNumber = 'Enter your medical registration number.';
      if (form.specialization.trim().length < 2) errors.specialization = 'Enter your specialization.';
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    try {
      const input = {
        role: form.role,
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      };
      if (form.role === 'DOCTOR') {
        input.medicalRegistrationNumber = form.medicalRegistrationNumber.trim();
        input.specialization = form.specialization.trim();
      }
      await requestMutation.mutateAsync(input);
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to send a verification code. Please try again.'));
    }
  }

  async function submitOtp(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');
    if (!/^\d{6}$/.test(otp)) {
      setFormError('Enter the 6-digit verification code from your email.');
      return;
    }
    try {
      await verifyMutation.mutateAsync({ email: form.email.trim(), otp });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to verify the code. Please try again.'));
    }
  }

  async function resendCode() {
    setFormError('');
    setNotice('');
    try {
      await resendMutation.mutateAsync({ email: form.email.trim() });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to resend the code. Please try again.'));
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">Start your record</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
        {mode === 'details' ? 'Create an account' : 'Verify your email'}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {mode === 'details' ? 'Your account is private to you.' : `We sent a verification code to ${form.email}.`}
      </p>

      {mode === 'details' ? (
        <form className="mt-6 space-y-4" onSubmit={submitDetails}>
          {formError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{formError}</p>}
          <fieldset>
            <legend className="mb-2 block text-sm font-medium text-slate-800">I am registering as</legend>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
              {[
                { role: 'PATIENT', label: 'Patient', description: 'Track my glucose', Icon: UserRound },
                { role: 'DOCTOR', label: 'Doctor', description: 'View assigned patients', Icon: HeartPulse },
              ].map(({ role, label, description, Icon }) => (
                <label
                  key={role}
                  className={`flex min-h-24 cursor-pointer flex-col justify-between rounded-2xl border p-3 transition-colors ${form.role === role ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-100' : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'}`}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="register-role"
                    value={role}
                    checked={form.role === role}
                    onChange={() => update('role', role)}
                  />
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{label}</span>
                    <Icon className="size-5 text-teal-800" aria-hidden="true" />
                  </span>
                  <span className="mt-2 text-xs text-slate-600">{description}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-800">Full name</label>
            <input id="register-name" autoComplete="name" required value={form.name} onChange={(event) => update('name', event.target.value)} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'register-name-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
            {fieldErrors.name && <p id="register-name-error" className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>}
          </div>
          <div>
            <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-800">Email</label>
            <input id="register-email" type="email" autoComplete="email" required value={form.email} onChange={(event) => update('email', event.target.value)} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'register-email-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
            {fieldErrors.email && <p id="register-email-error" className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>}
          </div>
          {form.role === 'DOCTOR' && <>
            <div>
              <label htmlFor="register-medical-registration" className="mb-1.5 block text-sm font-medium text-slate-800">Medical registration number</label>
              <input id="register-medical-registration" autoComplete="off" required minLength={3} maxLength={80} value={form.medicalRegistrationNumber} onChange={(event) => update('medicalRegistrationNumber', event.target.value)} aria-invalid={Boolean(fieldErrors.medicalRegistrationNumber)} aria-describedby={fieldErrors.medicalRegistrationNumber ? 'register-medical-registration-error' : 'register-medical-registration-help'} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
              {fieldErrors.medicalRegistrationNumber && <p id="register-medical-registration-error" className="mt-1 text-xs text-red-700">{fieldErrors.medicalRegistrationNumber}</p>}
              <p id="register-medical-registration-help" className="mt-1 text-xs text-slate-500">This information is self-reported and is not verified by Sweety.</p>
            </div>
            <div>
              <label htmlFor="register-specialization" className="mb-1.5 block text-sm font-medium text-slate-800">Specialization</label>
              <input id="register-specialization" autoComplete="organization-title" required minLength={2} maxLength={120} value={form.specialization} onChange={(event) => update('specialization', event.target.value)} aria-invalid={Boolean(fieldErrors.specialization)} aria-describedby={fieldErrors.specialization ? 'register-specialization-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
              {fieldErrors.specialization && <p id="register-specialization-error" className="mt-1 text-xs text-red-700">{fieldErrors.specialization}</p>}
            </div>
          </>}
          <div>
            <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-800">Password</label>
            <div className="relative">
              <input id="register-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.password} onChange={(event) => update('password', event.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'register-password-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 pr-12 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
              <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div>
            {fieldErrors.password && <p id="register-password-error" className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>}
          </div>
          <div>
            <label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-medium text-slate-800">Confirm password</label>
            <input id="register-confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
            {fieldErrors.confirmPassword && <p id="register-confirm-error" className="mt-1 text-xs text-red-700">{fieldErrors.confirmPassword}</p>}
          </div>
          <button disabled={requestMutation.isPending} className="min-h-11 w-full rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">
            {requestMutation.isPending ? 'Sending verification code…' : 'Send verification code'}
          </button>
        </form>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={submitOtp}>
          {formError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{formError}</p>}
          {notice && <p className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900" role="status">{notice}</p>}
          <div>
            <label htmlFor="signup-otp" className="mb-1.5 block text-sm font-medium text-slate-800">6-digit verification code</label>
            <input id="signup-otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} aria-describedby="signup-otp-help" className="min-h-12 w-full rounded-xl border border-slate-300 px-3 text-center text-xl tracking-[0.35em] outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
            <p id="signup-otp-help" className="mt-1 text-xs text-slate-600">The code expires after {otpExpiresInMinutes} minutes.</p>
          </div>
          <button disabled={verifyMutation.isPending} className="min-h-11 w-full rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">
            {verifyMutation.isPending ? 'Verifying…' : 'Verify and create account'}
          </button>
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" onClick={() => { setMode('details'); setFormError(''); setNotice(''); }} className="font-medium text-slate-600 underline underline-offset-4">Back to details</button>
            <button type="button" onClick={resendCode} disabled={resendWait > 0 || resendMutation.isPending} className="font-semibold text-teal-800 underline underline-offset-4 disabled:cursor-not-allowed disabled:text-slate-400">
              {resendMutation.isPending ? 'Sending…' : resendWait > 0 ? `Resend in ${resendWait}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}

      <p className="mt-5 text-center text-sm text-slate-600">Already have an account? <Link to="/login" className="font-semibold text-teal-800 underline underline-offset-4">Log in</Link></p>
    </div>
  );
}
