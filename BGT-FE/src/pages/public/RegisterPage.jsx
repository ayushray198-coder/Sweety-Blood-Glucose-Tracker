import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { registerAccount } from '../../features/auth/api/authApi.js';
import { sessionRestored } from '../../features/auth/authSlice.js';
import { sessionQueryKey } from '../../features/auth/hooks/useSession.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: ({ user }) => {
      dispatch(sessionRestored(user));
      queryClient.setQueryData(sessionQueryKey, { user });
      navigate('/dashboard', { replace: true });
    },
  });

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
  }

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    const errors = {};
    if (form.name.trim().length < 2) errors.name = 'Enter your name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.';
    if (form.password.length < 8) errors.password = 'Use at least 8 characters.';
    else if (new TextEncoder().encode(form.password).length > 72) errors.password = 'Password must not exceed 72 UTF-8 bytes.';
    if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match.';
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    try {
      await mutation.mutateAsync({ name: form.name.trim(), email: form.email.trim(), password: form.password });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to create your account. Please try again.'));
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">Start your record</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Create an account</h1>
      <p className="mt-2 text-sm text-slate-600">Your account is private to you.</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        {formError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{formError}</p>}
        <div><label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-800">Name</label><input id="register-name" autoComplete="name" required value={form.name} onChange={(event) => update('name', event.target.value)} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'register-name-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />{fieldErrors.name && <p id="register-name-error" className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>}</div>
        <div><label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-800">Email</label><input id="register-email" type="email" autoComplete="email" required value={form.email} onChange={(event) => update('email', event.target.value)} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'register-email-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />{fieldErrors.email && <p id="register-email-error" className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>}</div>
        <div><label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-800">Password</label><div className="relative"><input id="register-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.password} onChange={(event) => update('password', event.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'register-password-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 pr-12 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>{fieldErrors.password && <p id="register-password-error" className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>}</div>
        <div><label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-medium text-slate-800">Confirm password</label><input id="register-confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.confirmPassword} onChange={(event) => update('confirmPassword', event.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-error' : undefined} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />{fieldErrors.confirmPassword && <p id="register-confirm-error" className="mt-1 text-xs text-red-700">{fieldErrors.confirmPassword}</p>}</div>
        <button disabled={mutation.isPending} className="min-h-11 w-full rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">{mutation.isPending ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">Already have an account? <Link to="/login" className="font-semibold text-teal-800 underline underline-offset-4">Log in</Link></p>
    </div>
  );
}
