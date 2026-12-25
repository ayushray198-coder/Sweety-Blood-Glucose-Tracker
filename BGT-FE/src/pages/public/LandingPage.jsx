import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChartNoAxesCombined, HeartPulse, LockKeyhole, Menu, Plus, X } from 'lucide-react';
import { TIME_SLOTS } from '../../features/readings/constants.js';
import sweetyMark from '../../assets/sweety-mark.svg';

const features = [
  { icon: CalendarDays, title: 'A simple daily rhythm', text: 'Keep your day organized around four familiar reading times.' },
  { icon: ChartNoAxesCombined, title: 'Clear personal reports', text: 'Review daily and monthly patterns using your own recorded readings.' },
  { icon: LockKeyhole, title: 'Private by design', text: 'Your account keeps your tracking data separate from other users.' },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen bg-[#F7FAF9] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-teal-900"><img src={sweetyMark} alt="" className="size-9" />Sweety</Link>
          <div className="hidden items-center gap-8 md:flex"><a href="#features" className="text-sm text-slate-600 hover:text-slate-950">Features</a><Link to="/login" className="text-sm font-medium text-slate-700 hover:text-teal-800">Log in</Link><Link to="/register" className="rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800">Get started</Link></div>
          <div className="flex items-center gap-1 md:hidden"><Link to="/register" className="min-h-10 rounded-xl bg-teal-800 px-3 py-2 text-sm font-semibold text-white">Get started</Link><button type="button" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} className="grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100">{menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}</button></div>
        </nav>
        {menuOpen && <nav className="space-y-1 border-t border-slate-100 bg-white p-3 md:hidden" aria-label="Mobile navigation"><a href="#features" onClick={() => setMenuOpen(false)} className="block min-h-11 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Features</a><Link to="/login" onClick={() => setMenuOpen(false)} className="block min-h-11 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Log in</Link></nav>}
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1fr_0.9fr] lg:px-8 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-[#E7F5EF] px-3 py-1.5 text-xs font-semibold text-teal-900"><HeartPulse className="size-4" /> A calmer way to keep track</p>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-tight tracking-[-0.04em] text-slate-950 sm:text-5xl lg:text-6xl">Your readings, organized around your day.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">Record glucose readings in one private place, then look back at clear daily and monthly summaries.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link to="/register" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-teal-800 px-5 font-semibold text-white shadow-sm hover:bg-teal-900">Create your account <ArrowRight className="size-4" /></Link><Link to="/login" className="inline-flex min-h-12 items-center rounded-xl border border-slate-300 bg-white px-5 font-semibold text-slate-800 hover:bg-slate-50">Log in</Link></div>
            <p className="mt-5 text-xs text-slate-500">A personal tracking tool. Not a substitute for medical advice.</p>
          </div>
          <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-[0_18px_60px_-32px_rgba(15,23,42,0.25)] sm:p-6" aria-label="Illustrative sample of a daily reading tracker">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4"><div><p className="text-sm font-semibold text-slate-950">Sample tracker</p><p className="mt-1 text-xs text-slate-500">Illustrative values, not account records</p></div><span className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900">2 of 4</span></div>
            <div className="mt-4 space-y-2.5">{TIME_SLOTS.map((slot, index) => <div key={slot.value} className="flex items-center justify-between rounded-2xl border border-slate-100 px-4 py-3"><div><p className="text-sm font-medium text-slate-800">{slot.label}</p><p className="mt-0.5 text-xs text-slate-500">{index < 2 ? 'Recorded today' : 'No reading yet'}</p></div>{index < 2 ? <span className="font-mono text-lg font-semibold tabular-nums text-slate-950">{index === 0 ? '108' : '142'} <span className="font-sans text-xs font-medium text-slate-500">mg/dl</span></span> : <span className="grid size-9 place-items-center rounded-xl bg-slate-50 text-slate-400"><Plus className="size-4" /></span>}</div>)}</div>
            <div className="mt-4 rounded-2xl bg-[#E7F5EF] p-4"><div className="flex items-center justify-between text-xs text-teal-950"><span className="font-medium">Daily progress</span><span>2 / 4 slots</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full w-1/2 rounded-full bg-teal-700" /></div></div>
          </div>
        </section>

        <section id="features" className="border-y border-slate-200 bg-white py-14 sm:py-18"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">Made for your routine</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">A clear place for the details.</h2></div><div className="mt-8 grid gap-4 md:grid-cols-3">{features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-slate-200 p-5"><span className="inline-grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-800"><Icon className="size-5" aria-hidden="true" /></span><h3 className="mt-4 font-semibold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div></section>
      </main>
      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-7 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"><Link to="/" className="font-semibold text-teal-900">Sweety</Link><p>Blood glucose tracking for personal records. Not medical advice.</p><div className="flex gap-5"><a href="#features" className="hover:text-slate-900">Features</a><Link to="/login" className="hover:text-slate-900">Log in</Link></div></footer>
    </div>
  );
}
