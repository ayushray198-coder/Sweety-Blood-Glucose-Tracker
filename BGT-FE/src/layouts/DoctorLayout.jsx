import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { HeartPulse, LogOut } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { logoutAccount } from '../features/auth/api/authApi.js';
import { clearSession } from '../features/auth/authSlice.js';
import { useToast } from '../hooks/useToast.js';
import { AssistantLaunchButton } from '../components/ai-assistant/AssistantLaunchButton.jsx';

export default function DoctorLayout() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  async function logout() {
    try {
      await logoutAccount();
      dispatch(clearSession());
      queryClient.clear();
      navigate('/login', { replace: true });
    } catch (error) {
      toast(error.response?.data?.message ?? 'Could not sign out. Please try again.', 'error');
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <NavLink to="/doctor" className="flex items-center gap-2 font-semibold text-teal-900"><HeartPulse className="size-5" />Sweety <span className="hidden font-normal text-slate-500 sm:inline">· Care view</span></NavLink>
          <div className="flex items-center gap-2 sm:gap-3"><span className="hidden text-sm text-slate-600 sm:inline">{user?.name}</span><button onClick={logout} className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-100"><LogOut className="size-4" />Sign out</button></div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-9"><Outlet /></main>
      <footer className="px-4 pb-6 text-center text-xs text-slate-500">Read-only patient tracking view. Not medical advice.</footer>
      <AssistantLaunchButton />
    </div>
  );
}
