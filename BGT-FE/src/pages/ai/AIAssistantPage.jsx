import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Check, Copy, MessageCircle, Plus, RefreshCw, Send, Sparkles, Trash2, UserRound, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ConfirmDialog } from '../../components/forms/ConfirmDialog.jsx';
import { ErrorState } from '../../components/feedback/ErrorState.jsx';
import { LoadingState } from '../../components/feedback/LoadingState.jsx';
import { SafeMarkdown } from '../../components/ai-assistant/SafeMarkdown.jsx';
import { useDoctorPatients } from '../../features/doctor/hooks/useDoctorReports.js';
import {
  useAssistantConversation,
  useAssistantConversations,
  useCreateAssistantConversation,
  useDeleteAssistantConversation,
  useRegenerateAssistantMessage,
  useSendAssistantMessage,
} from '../../features/ai-assistant/hooks/useAiAssistant.js';
import { getApiErrorMessage } from '../../utils/apiErrors.js';

const patientSuggestions = [
  'Summarize my readings today',
  'Compare this month with last month',
  'Which reading slots are missing?',
  'What questions should I ask my doctor?',
];

const doctorSuggestions = [
  'Summarize this patient’s readings',
  'Compare the patient’s monthly reports',
  'Identify missing reading dates',
  'Draft a patient-friendly report explanation',
];
const emptyList = [];

function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function RecordSummaryCards({ summary, reportHref }) {
  if (!summary?.reports?.length) return null;
  return (
    <div className="mt-3 space-y-3" aria-label="Recorded data used for this response">
      {summary.reports.map((report) => (
        <section key={`${report.label}-${report.from}`} className="rounded-xl border border-teal-100 bg-teal-50/70 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-xs font-semibold text-teal-950">{report.label}</h4>
            <p className="text-xs text-teal-900">Data range: {report.from} to {report.to}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Readings', report.count],
              ['Average', report.average === null ? '—' : `${report.average} mg/dl`],
              ['Highest', report.highest === null ? '—' : `${report.highest} mg/dl`],
              ['Lowest', report.lowest === null ? '—' : `${report.lowest} mg/dl`],
            ].map(([label, value]) => <div key={label} className="rounded-lg border border-white bg-white/80 px-2.5 py-2"><p className="text-[11px] text-slate-500">{label}</p><p className="mt-0.5 text-sm font-semibold text-slate-900">{value}</p></div>)}
          </div>
          {report.missingSlots?.length > 0 && <p className="mt-3 text-xs text-slate-700"><span className="font-semibold">Missing slots:</span> {report.missingSlots.join(', ')}</p>}
          <Link to={reportHref} className="mt-3 inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-teal-800 hover:bg-teal-100">Open reports</Link>
        </section>
      ))}
      {summary.incompleteDates?.length > 0 && <section className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs font-semibold text-slate-800">Dates with fewer than four saved slots</p><ul className="mt-2 flex flex-wrap gap-1.5">{summary.incompleteDates.slice(0, 8).map((item) => <li key={item.date} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">{item.date} · {item.recordedCount}/4</li>)}</ul><p className="mt-2 text-xs text-slate-500">Showing up to eight dates. Missing entries do not describe a health condition.</p></section>}
    </div>
  );
}

function MessageStatus({ message }) {
  if (message.role !== 'ASSISTANT') return null;
  if (message.generationMode === 'AI') {
    return <p className="mt-2 text-[11px] text-slate-500">AI-generated · educational draft; review medical decisions with a qualified professional.</p>;
  }
  if (message.metadata?.aiStatus === 'record-based') {
    return <p className="mt-2 text-[11px] text-slate-500">Calculated from saved records on this server. No external provider received these record details.</p>;
  }
  if (message.metadata?.aiStatus === 'unavailable') {
    return <p className="mt-2 text-[11px] text-slate-500">AI generation is unavailable; this reply uses Sweety’s built-in assistant.</p>;
  }
  if (message.metadata?.aiStatus === 'consent-required') {
    return <p className="mt-2 text-[11px] text-slate-500">Private mode · no external AI provider received this message.</p>;
  }
  if (message.metadata?.aiStatus === 'no-record-context') {
    return <p className="mt-2 text-[11px] text-slate-500">Select an assigned patient for a record-based answer.</p>;
  }
  return <p className="mt-2 text-[11px] text-slate-500">Built-in record and education assistant.</p>;
}

export default function AIAssistantPage() {
  const user = useSelector((state) => state.auth.user);
  const isDoctor = user.role === 'DOCTOR';
  const doctorPatientsQuery = useDoctorPatients(isDoctor ? user.id : null);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [activeConversationId, setActiveConversationId] = useState('');
  const [draft, setDraft] = useState('');
  const [externalConsent, setExternalConsent] = useState(false);
  const [pendingText, setPendingText] = useState('');
  const [streamedText, setStreamedText] = useState('');
  const [requestError, setRequestError] = useState('');
  const [retryPayload, setRetryPayload] = useState(null);
  const [copyState, setCopyState] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => globalThis.matchMedia?.('(min-width: 1024px)').matches ?? true);
  const messagesEndRef = useRef(null);
  const activeAbortRef = useRef(null);

  const conversationsQuery = useAssistantConversations(user.id);
  const conversationQuery = useAssistantConversation(user.id, activeConversationId);
  const createMutation = useCreateAssistantConversation(user.id);
  const deleteMutation = useDeleteAssistantConversation(user.id);
  const sendMutation = useSendAssistantMessage(user.id);
  const regenerateMutation = useRegenerateAssistantMessage(user.id);

  const conversations = conversationsQuery.data ?? emptyList;
  const visibleConversations = useMemo(() => conversations.filter((conversation) => (
    isDoctor ? (conversation.patientId ?? '') === selectedPatientId : true
  )), [conversations, isDoctor, selectedPatientId]);
  const messages = conversationQuery.data?.messages ?? emptyList;
  const patients = doctorPatientsQuery.data ?? emptyList;
  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);
  const backPath = isDoctor ? '/doctor' : '/dashboard';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: streamedText ? 'auto' : 'smooth', block: 'end' });
  }, [messages, pendingText, streamedText]);

  useEffect(() => () => activeAbortRef.current?.abort(), []);

  function startNewChat() {
    activeAbortRef.current?.abort();
    setActiveConversationId('');
    setDraft('');
    setRequestError('');
    setRetryPayload(null);
    setExternalConsent(false);
    setPendingText('');
    setStreamedText('');
  }

  async function submitMessage(messageText = draft, existingPayload = null) {
    const message = messageText.trim();
    if (!message || sendMutation.isPending || createMutation.isPending || regenerateMutation.isPending) return;
    setRequestError('');
    setStreamedText('');
    const abortController = new AbortController();
    activeAbortRef.current = abortController;
    let payload = existingPayload;
    try {
      if (!payload) {
        let conversationId = activeConversationId;
        if (!conversationId) {
          const conversation = await createMutation.mutateAsync({
            ...(isDoctor && selectedPatientId ? { patientId: selectedPatientId } : {}),
          });
          conversationId = conversation.id;
          setActiveConversationId(conversationId);
        }
        payload = {
          conversationId,
          message,
          clientRequestId: createRequestId(),
          externalProcessingConsent: externalConsent,
        };
        setRetryPayload(payload);
      }
      setPendingText(payload.message);
      await sendMutation.mutateAsync({
        ...payload,
        signal: abortController.signal,
        onToken: (event) => setStreamedText((current) => event.type === 'reset' ? '' : `${current}${event.text ?? ''}`),
      });
      setDraft('');
      setExternalConsent(false);
      setRetryPayload(null);
    } catch (error) {
      setRequestError(abortController.signal.aborted ? 'Response stopped. You can retry this message.' : getApiErrorMessage(error, 'Sweety AI could not answer right now. You can retry this message.'));
    } finally {
      setPendingText('');
      setStreamedText('');
      if (activeAbortRef.current === abortController) activeAbortRef.current = null;
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      if (activeConversationId === deleteTarget.id) startNewChat();
      setDeleteTarget(null);
    } catch (error) {
      setRequestError(getApiErrorMessage(error, 'Could not delete this conversation. Please try again.'));
    }
  }

  async function copyMessage(message) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopyState(message.id);
      window.setTimeout(() => setCopyState(''), 1500);
    } catch {
      setRequestError('Copy is unavailable in this browser. Select the response text to copy it.');
    }
  }

  async function regenerate(message) {
    if (!message.replyToId || !activeConversationId || regenerateMutation.isPending) return;
    setRequestError('');
    setStreamedText('');
    const abortController = new AbortController();
    activeAbortRef.current = abortController;
    try {
      await regenerateMutation.mutateAsync({
        conversationId: activeConversationId,
        messageId: message.replyToId,
        externalProcessingConsent: externalConsent,
        signal: abortController.signal,
        onToken: (event) => setStreamedText((current) => event.type === 'reset' ? '' : `${current}${event.text ?? ''}`),
      });
      setExternalConsent(false);
    } catch (error) {
      setRequestError(abortController.signal.aborted ? 'Response stopped. Regenerate when you are ready.' : getApiErrorMessage(error, 'Could not regenerate the response. Please try again.'));
    } finally {
      setStreamedText('');
      if (activeAbortRef.current === abortController) activeAbortRef.current = null;
      setExternalConsent(false);
    }
  }

  const suggestions = isDoctor && !selectedPatientId
    ? ['How do I add a patient?', 'What can I ask the assistant?']
    : isDoctor ? doctorSuggestions : patientSuggestions;

  return (
    <div className="fixed inset-0 z-50 flex bg-[#F7FAF9] p-2 text-slate-900 lg:static lg:z-auto lg:h-[calc(100dvh-11rem)] lg:min-h-[38rem] lg:bg-transparent lg:p-0">
      {sidebarOpen && <aside className="absolute inset-y-2 left-2 z-20 flex w-[min(19rem,calc(100vw-1rem))] flex-col rounded-2xl border border-slate-200 bg-white shadow-xl lg:static lg:inset-auto lg:w-64 lg:shrink-0 lg:rounded-r-none lg:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <div><p className="text-sm font-semibold text-slate-950">Conversations</p><p className="mt-0.5 text-xs text-slate-500">Private to your account</p></div>
          <div className="flex items-center gap-1"><button type="button" onClick={startNewChat} aria-label="New chat" className="grid size-10 place-items-center rounded-xl bg-teal-800 text-white hover:bg-teal-900"><Plus className="size-5" /></button><button type="button" onClick={() => setSidebarOpen(false)} aria-label="Hide conversation history" className="grid size-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"><X className="size-4" /></button></div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {conversationsQuery.isPending ? <p className="p-3 text-sm text-slate-500">Loading conversations…</p> : conversationsQuery.isError ? <div className="p-3 text-sm text-red-700"><p>Could not load history.</p><button type="button" onClick={() => conversationsQuery.refetch()} className="mt-1 min-h-9 font-semibold underline underline-offset-2">Retry</button></div> : visibleConversations.length === 0 ? <p className="p-3 text-sm leading-5 text-slate-500">Your chats will appear here. They are visible only to your account.</p> : visibleConversations.map((conversation) => <div key={conversation.id} className={`mb-1 flex items-center gap-1 rounded-xl ${activeConversationId === conversation.id ? 'bg-teal-50' : 'hover:bg-slate-50'}`}>
            <button type="button" onClick={() => { activeAbortRef.current?.abort(); setStreamedText(''); setActiveConversationId(conversation.id); setRequestError(''); setRetryPayload(null); }} className="min-w-0 flex-1 px-3 py-2.5 text-left">
              <span className="block truncate text-sm font-medium text-slate-800">{conversation.title}</span>
              {isDoctor && conversation.patientName && <span className="mt-0.5 block truncate text-xs text-slate-500">{conversation.patientName}</span>}
            </button>
            <button type="button" onClick={() => setDeleteTarget(conversation)} aria-label={`Delete ${conversation.title}`} className="mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
          </div>)}
        </div>
        <div className="border-t border-slate-100 p-3 text-xs text-slate-500">Chat messages are not used to change or update readings.</div>
      </aside>}

      <section className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:rounded-l-none" aria-label="Sweety AI chat">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button type="button" onClick={() => setSidebarOpen((value) => !value)} aria-label={sidebarOpen ? 'Hide conversation history' : 'Show conversation history'} className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"><MessageCircle className="size-4" /></button>
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800"><Sparkles className="size-5" /></div>
            <div className="min-w-0"><h1 className="truncate font-semibold text-slate-950">Sweety AI</h1><p className="text-xs text-slate-500">{isDoctor ? 'Doctor assistant · reports stay read-only' : 'Patient assistant · your records only'}</p></div>
          </div>
          <div className="flex items-center gap-2">
            {isDoctor && <div className="min-w-36"><label className="sr-only" htmlFor="assistant-patient">Patient context</label><select id="assistant-patient" value={selectedPatientId} onChange={(event) => { activeAbortRef.current?.abort(); setStreamedText(''); setSelectedPatientId(event.target.value); setActiveConversationId(''); setRetryPayload(null); setRequestError(''); }} disabled={doctorPatientsQuery.isPending} className="min-h-9 max-w-48 rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100"><option value="">General chat</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}</select>{selectedPatient && <span className="mt-0.5 block truncate text-[10px] text-slate-500">Assigned patient: {selectedPatient.name}</span>}</div>}
            <Link to={backPath} className="inline-flex min-h-9 items-center rounded-lg px-2 text-xs font-semibold text-teal-800 hover:bg-teal-50">Back</Link>
          </div>
        </header>

        {isDoctor && doctorPatientsQuery.isError && <div className="p-3"><ErrorState error={doctorPatientsQuery.error} onRetry={() => doctorPatientsQuery.refetch()} title="Assigned patient list unavailable" /></div>}
        {activeConversationId && conversationQuery.isError && <div className="p-3"><ErrorState error={conversationQuery.error} onRetry={() => conversationQuery.refetch()} title="Conversation unavailable" /></div>}

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
          {!activeConversationId && !pendingText && <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center py-6">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-800"><Bot className="size-7" /></div>
            <h2 className="mt-4 text-center text-xl font-semibold text-slate-950">How can I help today?</h2>
            <p className="mx-auto mt-2 max-w-lg text-center text-sm leading-6 text-slate-600">I can explain saved records and help with general glucose education. I don’t diagnose or recommend medication changes.</p>
            {isDoctor && !selectedPatientId && <p className="mt-3 text-center text-xs text-slate-500">Choose an assigned patient above for record-based answers. No patient records are loaded in general chat.</p>}
            <div className="mt-6 grid gap-2 sm:grid-cols-2">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => setDraft(suggestion)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-left text-sm text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/50">{suggestion}</button>)}</div>
          </div>}

          {activeConversationId && conversationQuery.isPending && <LoadingState label="Loading conversation…" />}
          {messages.map((message) => <article key={message.id} className={`mb-4 flex ${message.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[min(48rem,95%)] rounded-2xl px-3.5 py-3 sm:px-4 ${message.role === 'USER' ? 'bg-teal-800 text-white' : 'border border-slate-200 bg-white text-slate-800'}`}>
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-75">{message.role === 'USER' ? <><UserRound className="size-3.5" />You</> : <><Sparkles className="size-3.5" />Sweety AI</>}</div>
              <SafeMarkdown content={message.content} />
              {message.role === 'ASSISTANT' && <RecordSummaryCards summary={message.metadata?.summary} reportHref={isDoctor ? '/doctor' : '/reports'} />}
              <MessageStatus message={message} />
              {message.role === 'ASSISTANT' && <div className="mt-2 flex justify-end gap-1">
                <button type="button" onClick={() => copyMessage(message)} aria-label="Copy response" className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800">{copyState === message.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{copyState === message.id ? 'Copied' : 'Copy'}</button>
                {message.replyToId && <button type="button" onClick={() => regenerate(message)} disabled={regenerateMutation.isPending || sendMutation.isPending} className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"><RefreshCw className="size-3.5" />Regenerate</button>}
              </div>}
            </div>
          </article>)}
          {pendingText && <div className="mb-4 flex justify-end"><div className="max-w-[85%] rounded-2xl bg-teal-800 px-4 py-3 text-sm text-white">{pendingText}</div></div>}
          {streamedText && <article className="mb-4 flex justify-start"><div className="max-w-[min(48rem,95%)] rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-slate-800 sm:px-4"><div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500"><Sparkles className="size-3.5" />Sweety AI</div><SafeMarkdown content={streamedText} /><p className="mt-2 text-[11px] text-slate-500">Streaming educational response…</p></div></article>}
          {(sendMutation.isPending || createMutation.isPending || regenerateMutation.isPending) && <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-500"><div className="flex items-center gap-2" role="status"><span className="flex gap-1" aria-hidden="true"><span className="size-2 animate-pulse rounded-full bg-teal-700" /><span className="size-2 animate-pulse rounded-full bg-teal-700 [animation-delay:120ms]" /><span className="size-2 animate-pulse rounded-full bg-teal-700 [animation-delay:240ms]" /></span>{streamedText ? 'Sweety AI is responding…' : 'Sweety AI is thinking…'}</div><button type="button" onClick={() => activeAbortRef.current?.abort()} className="min-h-8 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Stop response</button></div>}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-slate-100 bg-white px-3 py-3 sm:px-5">
          {requestError && <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-sm text-red-800" role="alert"><span>{requestError}</span>{(retryPayload || draft.trim()) && <button type="button" onClick={() => retryPayload ? submitMessage(retryPayload.message, retryPayload) : submitMessage(draft)} disabled={sendMutation.isPending || createMutation.isPending} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-red-100 disabled:opacity-50"><RefreshCw className="size-3.5" />Retry</button>}</div>}
          <form onSubmit={(event) => { event.preventDefault(); void submitMessage(); }} className="flex items-end gap-2">
            <label className="sr-only" htmlFor="assistant-message">Message Sweety AI</label>
            <textarea id="assistant-message" rows={2} maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submitMessage(); } }} placeholder={isDoctor && selectedPatient ? `Ask about ${selectedPatient.name}’s assigned records…` : 'Ask a question…'} disabled={sendMutation.isPending || createMutation.isPending || regenerateMutation.isPending} className="max-h-36 min-h-12 min-w-0 flex-1 resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50" />
            <button type="submit" disabled={!draft.trim() || sendMutation.isPending || createMutation.isPending || regenerateMutation.isPending} aria-label="Send message" className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-800 text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"><Send className="size-4" /></button>
          </form>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-2 text-[11px] text-slate-500">
            <label className="flex max-w-3xl cursor-pointer items-start gap-2 leading-4"><input type="checkbox" checked={externalConsent} onChange={(event) => setExternalConsent(event.target.checked)} className="mt-0.5 accent-teal-800" /><span>Optional: send this and up to four recent non-record messages to OpenAI. Do not include patient names or contact details. Saved readings stay on Sweety.</span></label>
            <span className="shrink-0">{draft.length}/2,000</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">No provider call without consent. Record summaries are not medical advice.</p>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this conversation?"
        description="Its messages will be permanently removed from your account."
        confirmLabel="Delete conversation"
        pending={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
