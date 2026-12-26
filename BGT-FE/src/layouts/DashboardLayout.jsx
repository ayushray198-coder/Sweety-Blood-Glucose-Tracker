import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, Bot, ChartNoAxesCombined, Droplets, LogOut, Menu, X } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { logoutAccount } from '../features/auth/api/authApi.js';
import { clearSession } from '../features/auth/authSlice.js';
import { useToast } from '../hooks/useToast.js';
import { AssistantLaunchButton } from '../components/ai-assistant/AssistantLaunchButton.jsx';

const links = [
  { to: '/dashboard', label: 'Overview', icon: Activity, end: true },
  { to: '/readings', label: 'Readings', icon: Droplets },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined },
  { to: '/assistant', label: 'Sweety AI', icon: Bot },
];

function SidebarLinks({ onNavigate }) {
  return links.map(({ to, label, icon: Icon, end }) => (
    <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${isActive ? 'bg-teal-50 text-teal-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`}>
      <Icon className="size-5" aria-hidden="true" />{label}
    </NavLink>
  ));
}

export default function DashboardLayout() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setProfileOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [profileOpen]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logoutAccount();
      dispatch(clearSession());
      queryClient.clear();
      navigate('/login', { replace: true });
      toast('You are signed out.');
    } catch (error) {
      toast(error.response?.data?.message ?? 'Could not sign out. Please try again.', 'error');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-slate-900 lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-6 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <NavLink to="/dashboard" className="mb-8 px-3 text-xl font-semibold tracking-tight text-teal-900">Sweety</NavLink>
        <nav className="space-y-1" aria-label="Main navigation"><SidebarLinks /></nav>
        <div className="mt-auto border-t border-slate-100 pt-5">
          <p className="truncate px-3 text-sm font-semibold text-slate-900">{user?.name}</p>
          <p className="mt-1 px-3 text-xs text-slate-500">Patient account</p>
          <button onClick={logout} disabled={loggingOut} className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"><LogOut className="size-5" />Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1 lg:ml-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-700 lg:hidden" onClick={() => setMenuOpen((value) => !value)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>{menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}</button>
            <span className="font-semibold text-teal-900 lg:hidden">Sweety</span>
            <span className="hidden text-sm text-slate-500 sm:inline">Your tracking space</span>
          </div>
          <div className="relative flex items-center gap-3">
            <span className="hidden text-right sm:block"><span className="block text-sm font-medium text-slate-900">{user?.name}</span><span className="block text-xs text-slate-500">Patient</span></span>
            <button type="button" onClick={() => setProfileOpen((value) => !value)} aria-haspopup="menu" aria-expanded={profileOpen} aria-label="Open profile menu" className="grid size-10 place-items-center rounded-full bg-teal-100 text-sm font-semibold text-teal-900 focus-visible:outline-2 focus-visible:outline-teal-700">{user?.name?.slice(0, 1).toUpperCase()}</button>
            {profileOpen && <div role="menu" aria-label="Profile menu" className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p><p className="truncate text-xs text-slate-500">{user?.email}</p></div><button role="menuitem" onClick={() => { setProfileOpen(false); void logout(); }} disabled={loggingOut} className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"><LogOut className="size-4" />Sign out</button></div>}
          </div>
        </header>
        {menuOpen && <nav className="space-y-1 border-b border-slate-200 bg-white p-3 lg:hidden" aria-label="Mobile navigation"><SidebarLinks onNavigate={() => setMenuOpen(false)} /></nav>}
        <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8 lg:py-9"><Outlet /></main>
        <footer className="px-4 pb-6 text-center text-xs text-slate-500 sm:px-6">Sweety is a tracking tool and does not replace medical advice.</footer>
      </div>
      <AssistantLaunchButton />
    </div>
  );
}
