import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { loginAccount } from '../../features/auth/api/authApi.js';
import { sessionRestored } from '../../features/auth/authSlice.js';
import { sessionQueryKey } from '../../features/auth/hooks/useSession.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const mutation = useMutation({
    mutationFn: loginAccount,
    onSuccess: ({ user }) => {
      dispatch(sessionRestored(user));
      queryClient.setQueryData(sessionQueryKey, { user });
      const intendedPath = location.state?.from;
      const safePath = typeof intendedPath === 'string' && intendedPath.startsWith('/') && !intendedPath.startsWith('//')
        ? intendedPath
        : user.role === 'DOCTOR' ? '/doctor' : '/dashboard';
      navigate(safePath, { replace: true });
    },
  });

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    try {
      await mutation.mutateAsync({ email: email.trim(), password });
    } catch (error) {
      setFormError(getApiErrorMessage(error, 'Unable to sign in. Please try again.'));
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">Welcome back</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Log in to Sweety</h1>
      <p className="mt-2 text-sm text-slate-600">Continue to your personal tracking space.</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        {formError && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{formError}</p>}
        <div><label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-800">Email</label><input id="login-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /></div>
        <div><label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-800">Password</label><div className="relative"><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 pr-12 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>
        <button disabled={mutation.isPending} className="min-h-11 w-full rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60">{mutation.isPending ? 'Signing in…' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">New to Sweety? <Link to="/register" className="font-semibold text-teal-800 underline underline-offset-4">Create an account</Link></p>
    </div>
  );
}
