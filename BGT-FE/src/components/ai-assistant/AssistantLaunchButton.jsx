import { useState } from 'react';
import { Bot, ExternalLink, Send, Sparkles, UserRound, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { SafeMarkdown } from './SafeMarkdown.jsx';
import { useDoctorPatients } from '../../features/doctor/hooks/useDoctorReports.js';
import { useCreateAssistantConversation, useSendAssistantMessage } from '../../features/ai-assistant/hooks/useAiAssistant.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

function makeRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function AssistantLaunchButton() {
  const { pathname } = useLocation();
  const isDoctor = pathname.startsWith('/doctor');
  if (pathname === '/assistant' || pathname === '/doctor/assistant') return null;
  return <AssistantQuickPanel isDoctor={isDoctor} />;
}

function AssistantQuickPanel({ isDoctor }) {
  const user = useSelector((state) => state.auth.user);
  const destination = isDoctor ? '/doctor/assistant' : '/assistant';
  const patientsQuery = useDoctorPatients(isDoctor ? user?.id : null);
  const createMutation = useCreateAssistantConversation(user?.id);
  const sendMutation = useSendAssistantMessage(user?.id);
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [retryText, setRetryText] = useState('');
  const patients = patientsQuery.data ?? [];
  const selectedPatient = patients.find((patient) => patient.id === patientId);
  const needsPatientContext = isDoctor && !patientId && /\b(readings?|reports?|average|trend|slots?|recorded|monthly|missing dates)\b/i.test(draft);

  function selectPatient(nextPatientId) {
    setPatientId(nextPatientId);
    setConversationId('');
    setMessages([]);
    setError('');
    setRetryText('');
  }

  async function sendMessage(text = draft, retryingText = '') {
    const message = text.trim();
    if (!message || createMutation.isPending || sendMutation.isPending) return;
    setError('');
    let nextConversationId = conversationId;
    let requestPayload = retryingText;
    try {
      if (!nextConversationId) {
        const created = await createMutation.mutateAsync(isDoctor && patientId ? { patientId } : {});
        nextConversationId = created.id;
        setConversationId(nextConversationId);
      }
      if (!requestPayload) requestPayload = makeRequestId();
      const result = await sendMutation.mutateAsync({
        conversationId: nextConversationId,
        message,
        clientRequestId: requestPayload,
        externalProcessingConsent: false,
      });
      setMessages((current) => [...current, result.userMessage, result.assistantMessage]);
      setDraft('');
      setRetryText('');
    } catch (requestError) {
      setRetryText(requestPayload);
      setError(getApiErrorMessage(requestError, 'Sweety AI could not answer right now. Try again.'));
    }
  }

  const pending = createMutation.isPending || sendMutation.isPending;
  const suggestion = isDoctor ? 'Summarize this patient’s readings' : 'Summarize my readings today';

  return (
    <div className="fixed bottom-5 right-4 z-40 flex flex-col items-end gap-3 sm:right-5">
      {open && <section role="dialog" aria-label="Sweety AI quick chat" className="flex h-[min(34rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20">
        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-800"><Sparkles className="size-4" /></span><div><h2 className="text-sm font-semibold text-slate-950">Sweety AI</h2><p className="text-[11px] text-slate-500">Private quick chat</p></div></div><div className="flex items-center gap-1"><Link to={destination} onClick={() => setOpen(false)} aria-label="Open full assistant" className="grid size-9 place-items-center rounded-lg text-teal-800 hover:bg-teal-50"><ExternalLink className="size-4" /></Link><button type="button" onClick={() => setOpen(false)} aria-label="Close Sweety AI quick chat" className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="size-4" /></button></div></header>
        {isDoctor && <div className="border-b border-slate-100 px-3 py-2"><label htmlFor="quick-assistant-patient" className="mb-1 block text-[11px] font-semibold text-slate-600">Assigned patient context</label><select id="quick-assistant-patient" value={patientId} onChange={(event) => selectPatient(event.target.value)} disabled={patientsQuery.isPending} className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700"><option value="">General chat</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select></div>}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
          {messages.length === 0 ? <div className="flex h-full min-h-36 flex-col items-center justify-center text-center"><span className="grid size-11 place-items-center rounded-2xl bg-teal-50 text-teal-800"><Bot className="size-5" /></span><p className="mt-3 text-sm font-semibold text-slate-900">A quick question?</p><p className="mt-1 max-w-64 text-xs leading-5 text-slate-500">{isDoctor && !selectedPatient ? 'Choose an assigned patient for record summaries.' : 'This panel stays in private mode. Open the full assistant for history and privacy controls.'}</p><button type="button" onClick={() => setDraft(suggestion)} disabled={isDoctor && !selectedPatient} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 disabled:opacity-50">{suggestion}</button></div> : messages.map((message) => <article key={message.id} className={`flex ${message.role === 'USER' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[92%] rounded-xl px-3 py-2 ${message.role === 'USER' ? 'bg-teal-800 text-white' : 'border border-slate-200 bg-white text-slate-800'}`}><p className="mb-1 flex items-center gap-1 text-[10px] font-semibold opacity-70">{message.role === 'USER' ? <><UserRound className="size-3" />You</> : 'Sweety AI'}</p>{message.role === 'ASSISTANT' ? <SafeMarkdown content={message.content} /> : <p className="whitespace-pre-wrap text-xs leading-5">{message.content}</p>}</div></article>)}
          {pending && <p role="status" className="text-xs text-slate-500">Sweety AI is thinking…</p>}
        </div>
        <div className="border-t border-slate-100 p-3">
          {error && <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-red-50 p-2 text-xs text-red-800" role="alert"><span>{error}</span><button type="button" onClick={() => sendMessage(draft || messages.at(-1)?.content || '', retryText)} disabled={pending} className="font-semibold underline">Retry</button></div>}
          <form onSubmit={(event) => { event.preventDefault(); void sendMessage(); }} className="flex items-end gap-2"><label className="sr-only" htmlFor="quick-assistant-message">Message Sweety AI</label><textarea id="quick-assistant-message" value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} maxLength={2000} placeholder={isDoctor && selectedPatient ? `Ask about ${selectedPatient.name}…` : 'Ask a question…'} className="min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" /><button type="submit" aria-label="Send quick message" disabled={!draft.trim() || pending || needsPatientContext} className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-800 text-white hover:bg-teal-900 disabled:opacity-50"><Send className="size-4" /></button></form>
          <p className="mt-2 text-[10px] leading-4 text-slate-500">Private mode; no external provider calls. Record replies are not medical advice.</p>
        </div>
      </section>}
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close Sweety AI quick chat' : 'Open Sweety AI assistant'} aria-expanded={open} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-800 px-4 text-sm font-semibold text-white shadow-lg shadow-teal-950/20 transition hover:-translate-y-0.5 hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><Sparkles className="size-4" aria-hidden="true" /><span className="hidden sm:inline">Ask Sweety AI</span><span className="sm:hidden">AI</span></button>
    </div>
  );
}
