"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { FiExternalLink, FiSend, FiSparkles, FiX } from "react-icons/fi";

const purposeOptions = [
  ["support", "Platform help"],
  ["career", "Career ideas"],
  ["profile", "Profile writing"],
  ["service", "Service writing"],
  ["social", "Post writing"],
  ["search", "Find services"],
  ["recruiter", "Recruiter help"],
];

function purposeForPath(pathname) {
  if (pathname === "/") return "search";
  if (pathname.startsWith("/dashboard/profile")) return "profile";
  if (pathname.startsWith("/dashboard/services")) return "service";
  if (pathname.startsWith("/feed")) return "social";
  if (pathname.startsWith("/recruiter")) return "recruiter";
  if (pathname.startsWith("/opportunities")) return "career";
  if (pathname.startsWith("/talent")) return "career";
  return "support";
}

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The assistant could not respond.");
  return payload;
}

function formatNaira(value) {
  if (!Number.isFinite(value)) return "Price not provided";
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
}

function SourceCard({ onDismiss, source }) {
  return (
    <article className="relative rounded-xl border border-line bg-page p-3 text-sm">
      <button aria-label={`Dismiss ${source.title || source.name || "recommendation"}`} className="absolute right-2 top-2 grid size-7 place-items-center rounded-full text-copy-muted hover:bg-surface-muted" onClick={onDismiss} type="button"><FiX aria-hidden="true" /></button>
      <p className="pr-8 text-[10px] font-bold uppercase tracking-[0.15em] text-brand">{source.type === "opportunity" ? "Opportunity" : source.type === "candidate" ? "Student profile" : "Service listing"}</p>
      <h3 className="mt-1 pr-6 font-semibold">{source.title || source.name}</h3>
      {source.category ? <p className="mt-1 text-xs text-copy-muted">{source.category}</p> : null}
      {source.provider?.name ? <p className="mt-1 text-xs text-copy-muted">By {source.provider.name}</p> : null}
      {source.headline ? <p className="mt-1 text-xs text-copy-muted">{source.headline}</p> : null}
      {source.description ? <p className="mt-2 line-clamp-3 text-xs leading-5 text-copy-muted">{source.description}</p> : null}
      {source.skills?.length ? <p className="mt-2 line-clamp-2 text-xs text-copy-muted">Skills: {source.skills.join(", ")}</p> : null}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        {source.type === "service" ? <span className="font-semibold">{formatNaira(source.priceNGN)}{source.ratingCount > 0 ? ` · ${source.ratingAverage.toFixed(1)} (${source.ratingCount})` : ""}</span> : <span className="text-copy-muted">{source.compensation || source.campus || source.university || ""}</span>}
        {source.href ? <Link className="inline-flex items-center gap-1 font-semibold text-brand hover:underline" href={source.href}>View <FiExternalLink aria-hidden="true" /></Link> : null}
      </div>
      {source.provider?.username ? <Link className="mt-2 inline-block text-xs font-semibold text-brand hover:underline" href={`/u/${encodeURIComponent(source.provider.username)}`}>View provider profile</Link> : null}
    </article>
  );
}

export default function AIAssistant() {
  const pathname = usePathname();
  const { data: session, status: sessionStatus } = useSession();
  const initialPurpose = useMemo(() => purposeForPath(pathname || "/"), [pathname]);
  const [open, setOpen] = useState(false);
  const [purpose, setPurpose] = useState(initialPurpose);
  const [available, setAvailable] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState([]);
  const [sources, setSources] = useState([]);
  const [dismissed, setDismissed] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const nextPurpose = purposeForPath(pathname || "/");
    setPurpose(nextPurpose);
    setHistory([]);
    setSources([]);
  }, [pathname]);

  useEffect(() => {
    if (!session?.user?.id) {
      setAvailable(false);
      return undefined;
    }
    let mounted = true;
    setCheckingStatus(true);
    fetch("/api/ai", { cache: "no-store" })
      .then(readPayload)
      .then((payload) => { if (mounted) { setAvailable(payload.available === true); setStatusError(""); } })
      .catch((statusFailure) => { if (mounted) { setAvailable(false); setStatusError(statusFailure.message || "Assistant status could not be loaded."); } })
      .finally(() => { if (mounted) setCheckingStatus(false); });
    return () => { mounted = false; };
  }, [session?.user?.id]);

  async function submit(event) {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || sending || !available || !session?.user?.id) return;
    setSending(true);
    setError("");
    try {
      const payload = await readPayload(await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, prompt, messages: history.slice(-6) }),
      }));
      setHistory((current) => [...current, { role: "user", content: prompt }, { role: "assistant", content: payload.text }].slice(-12));
      setSources(Array.isArray(payload.sources) ? payload.sources : []);
      setDismissed([]);
      setDraft("");
    } catch (requestError) {
      setError(requestError.message || "The assistant could not complete this request.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-[70] sm:bottom-6 sm:right-6">
      {open ? (
        <section aria-label="Campus SkillHub AI assistant" aria-modal="false" className="mb-3 flex h-[min(42rem,calc(100dvh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface text-copy shadow-2xl" role="dialog">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="grid size-9 place-items-center rounded-xl bg-brand text-white"><FiSparkles aria-hidden="true" /></span>
            <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">SkillHub assistant</h2><p className="text-xs text-copy-muted">{available ? "Grounded in your permitted context" : "Provider setup required"}</p></div>
            <button aria-label="Close assistant" className="grid size-9 place-items-center rounded-full text-copy-muted hover:bg-surface-muted" onClick={() => setOpen(false)} type="button"><FiX aria-hidden="true" /></button>
          </header>

          <div className="border-b border-line px-4 py-3">
            <label className="text-xs font-semibold" htmlFor="ai-purpose">Help with</label>
            <select className="mt-1 min-h-10 w-full rounded-xl border border-line bg-page px-3 text-sm" id="ai-purpose" onChange={(event) => { setPurpose(event.target.value); setHistory([]); setSources([]); setError(""); }} value={purpose}>
              {purposeOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {!session?.user?.id && sessionStatus !== "loading" ? <div className="rounded-xl border border-line bg-page p-4 text-sm"><p>Sign in to use career, writing, and discovery help.</p><Link className="mt-3 inline-flex font-semibold text-brand hover:underline" href="/auth/login?callbackUrl=%2F">Sign in</Link></div> : null}
            {sessionStatus === "loading" || checkingStatus ? <p className="text-sm text-copy-muted">Checking assistant setup…</p> : null}
            {session?.user?.id && !available && !checkingStatus ? <div className="rounded-xl border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">{statusError || "AI assistance is disabled. Configure SPACEXAI_API_KEY on the server to enable it."}</div> : null}
            {history.map((item, index) => <div className={`rounded-xl px-3 py-2 text-sm leading-6 ${item.role === "assistant" ? "mr-5 border border-line bg-page" : "ml-5 bg-brand text-white"}`} key={`${index}-${item.role}`}>{item.content}</div>)}
            {sources.filter((source) => !dismissed.includes(source.id)).map((source) => <SourceCard key={`${source.type}-${source.id}`} onDismiss={() => setDismissed((current) => [...current, source.id])} source={source} />)}
            {sending ? <p className="text-sm text-copy-muted" role="status">Thinking…</p> : null}
            {error ? <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</p> : null}
          </div>

          <form className="border-t border-line p-3" onSubmit={submit}>
            <label className="sr-only" htmlFor="ai-prompt">Ask a question or paste a draft</label>
            <textarea className="min-h-20 w-full resize-y rounded-xl border border-line bg-page px-3 py-2 text-sm leading-5 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" disabled={!available || !session?.user?.id} id="ai-prompt" maxLength={1600} onChange={(event) => setDraft(event.target.value)} placeholder={available ? "Ask a question or paste a draft…" : "Assistant unavailable"} value={draft} />
            <div className="mt-2 flex items-center justify-between gap-3"><p className="text-[10px] leading-4 text-copy-muted">AI suggestions can be wrong. Confirm facts before publishing.</p><button aria-label="Send to assistant" className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={!available || !draft.trim() || sending} type="submit"><FiSend aria-hidden="true" /></button></div>
          </form>
        </section>
      ) : null}
      <button aria-expanded={open} aria-label={open ? "Close AI assistant" : "Open AI assistant"} className="ml-auto flex min-h-12 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => setOpen((current) => !current)} type="button"><FiSparkles aria-hidden="true" /> Assistant</button>
    </div>
  );
}
