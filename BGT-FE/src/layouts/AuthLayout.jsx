import { Link, Outlet } from 'react-router-dom';
import sweetyMark from '../assets/sweety-mark.svg';

export default function AuthLayout() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7FAF9] px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2 text-xl font-semibold tracking-tight text-teal-900">
          <img src={sweetyMark} alt="" className="size-10" />
          Sweety
        </Link>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Outlet />
        </div>
      </div>
    </main>
  );
}
