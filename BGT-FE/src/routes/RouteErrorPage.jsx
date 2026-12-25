import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';

export default function RouteErrorPage() {
  const error = useRouteError();
  const title = isRouteErrorResponse(error) && error.status === 404 ? 'Page not found' : 'This page ran into a problem';
  return <main className="mx-auto max-w-xl px-6 py-20 text-center"><h1 className="text-2xl font-semibold text-slate-950">{title}</h1><p className="mt-2 text-slate-600">Return home and open the page again.</p><Link className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white" to="/">Go to Sweety</Link></main>;
}
