import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return <main className="mx-auto max-w-xl px-6 py-24 text-center"><p className="text-sm font-semibold text-teal-800">404 · Page not found</p><h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">We couldn’t find that page.</h1><p className="mt-3 text-slate-600">The link may be out of date, or the page may have moved.</p><Link to="/" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white"><ArrowLeft className="size-4" />Back to Sweety</Link></main>;
}
