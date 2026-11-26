"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiBriefcase, FiMapPin, FiSearch } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

const typeLabels = { job: "Full-time / part-time", internship: "Internship", freelance: "Freelance" };

function formatDate(value) {
  if (!value) return "Recently posted";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recently posted" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}

export default function JobBoard({ currentUserId }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [type, setType] = useState("");
  const [activeType, setActiveType] = useState("");
  const [applicationJob, setApplicationJob] = useState(null);
  const [proposal, setProposal] = useState("");
  const [applying, setApplying] = useState(false);

  const loadJobs = useCallback(async ({ append = false, nextCursor = "" } = {}) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "30" });
      if (activeQuery) params.set("q", activeQuery);
      if (activeType) params.set("type", activeType);
      if (nextCursor) params.set("cursor", nextCursor);
      const payload = await readPayload(await fetch(`/api/jobs?${params}`, { cache: "no-store" }));
      setJobs((current) => append ? [...current, ...payload.jobs] : payload.jobs);
      setCursor(payload.nextCursor);
      setHasMore(payload.hasMore);
    } catch (loadError) {
      setError(loadError.message || "Opportunities could not be loaded.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeQuery, activeType]);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  async function submitApplication(event) {
    event.preventDefault();
    if (!applicationJob) return;
    setApplying(true);
    setError("");
    try {
      await readPayload(await fetch(`/api/jobs/${encodeURIComponent(applicationJob.id)}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposal }),
      }));
      setNotice(`Application sent to ${applicationJob.company?.name || "the recruiter"}.`);
      setApplicationJob(null);
      setProposal("");
    } catch (applyError) {
      setError(applyError.message || "Your application could not be sent.");
    } finally {
      setApplying(false);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    setActiveQuery(query.trim());
    setActiveType(type);
  }

  return (
    <main className="min-h-[75vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-9 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Campus opportunities</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Work that fits your next step</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-muted">Explore jobs, internships, and freelance roles shared by organisations looking for student talent.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button href="/talent" variant="secondary">Explore student talent <FiArrowUpRight aria-hidden="true" /></Button>
            <Button href="/recruiter">Recruiter tools <FiBriefcase aria-hidden="true" /></Button>
          </div>
        </header>

        <Card className="p-4 sm:p-5">
          <form className="grid gap-3 md:grid-cols-[1fr_14rem_auto]" onSubmit={submitSearch}>
            <TextField aria-label="Search opportunities" onChange={(event) => setQuery(event.target.value)} placeholder="Role, skill, campus, or keyword" value={query} />
            <label className="block">
              <span className="sr-only">Opportunity type</span>
              <select className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-copy" onChange={(event) => setType(event.target.value)} value={type}>
                <option value="">All opportunity types</option>
                <option value="job">Jobs</option>
                <option value="internship">Internships</option>
                <option value="freelance">Freelance</option>
              </select>
            </label>
            <Button type="submit"><FiSearch aria-hidden="true" /> Search</Button>
          </form>
        </Card>

        {notice ? <div className="mt-5 rounded-xl border border-emerald-300/50 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-100" role="status">{notice}<Link className="ml-2 font-semibold underline" href="/dashboard/applications">View applications</Link></div> : null}
        {error ? <div className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}

        <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-label="Open opportunities" className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-semibold">Open opportunities</h2>
              <span className="text-xs text-copy-muted">{loading ? "Loading…" : `${jobs.length} shown`}</span>
            </div>
            {loading ? <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" role="status" /> : jobs.length ? (
              <>
              {jobs.map((job) => (
                <Card className="p-5 sm:p-6" key={job.id}>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><FiBriefcase aria-hidden="true" /></span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">{typeLabels[job.type] || "Opportunity"}</p>
                        <h3 className="mt-1 text-lg font-semibold sm:text-xl">{job.title}</h3>
                        <p className="mt-1 text-sm text-copy-muted">{job.company?.name || "Organisation"}</p>
                      </div>
                    </div>
                    <time className="text-xs text-copy-muted">{formatDate(job.createdAt)}</time>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-copy-muted">
                    {job.campus ? <span>{job.campus}</span> : null}
                    {job.location ? <span className="inline-flex items-center gap-1"><FiMapPin aria-hidden="true" />{job.location}</span> : null}
                    {job.compensation ? <span className="font-semibold text-copy">{job.compensation}</span> : null}
                  </div>
                  <p className="mt-4 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-copy-muted">{job.description}</p>
                  {job.skills?.length ? <div className="mt-4 flex flex-wrap gap-2">{job.skills.map((skill) => <span className="rounded-full border border-line bg-page px-2.5 py-1 text-xs text-copy-muted" key={skill}>{skill}</span>)}</div> : null}
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    {currentUserId ? <Button onClick={() => { setApplicationJob(job); setError(""); }} size="small">Apply now <FiArrowUpRight aria-hidden="true" /></Button> : <Button href="/auth/login?callbackUrl=%2Fopportunities" size="small">Sign in to apply</Button>}
                    <Button href={job.company?.id ? `/companies/${encodeURIComponent(job.company.id)}` : "/opportunities"} size="small" variant="secondary">Company profile</Button>
                  </div>
                  {applicationJob?.id === job.id ? (
                    <form className="mt-5 space-y-3 rounded-2xl bg-page p-4" onSubmit={submitApplication}>
                      <label className="block text-sm font-semibold" htmlFor={`proposal-${job.id}`}>Application note</label>
                      <p className="text-xs leading-5 text-copy-muted">Share what you can contribute. Your public profile skills and education will be included; your email stays private.</p>
                      <textarea className="min-h-28 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-6 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" id={`proposal-${job.id}`} maxLength={2000} minLength={30} onChange={(event) => setProposal(event.target.value)} placeholder="Why are you interested in this opportunity?" required value={proposal} />
                      <div className="flex gap-2">
                        <Button disabled={applying || proposal.trim().length < 30} size="small" type="submit">{applying ? "Sending…" : "Send application"}</Button>
                        <Button onClick={() => setApplicationJob(null)} size="small" variant="secondary">Cancel</Button>
                      </div>
                    </form>
                  ) : null}
                </Card>
              ))}
              {hasMore ? <div className="pt-2 text-center"><Button disabled={loadingMore} onClick={() => loadJobs({ append: true, nextCursor: cursor })} variant="secondary">{loadingMore ? "Loading…" : "Load more opportunities"}</Button></div> : null}
              </>
            ) : (
              <Card><EmptyState description={activeQueryOrType(activeQuery, activeType) ? "Try a broader search or another opportunity type." : "Recruiters will publish roles here when their company profiles are ready."} icon={<FiBriefcase aria-hidden="true" />} title="No open opportunities yet" /></Card>
            )}
          </section>
          <aside className="space-y-4 lg:sticky lg:top-24">
            <Card className="p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">For students</p>
              <h2 className="mt-2 text-lg font-semibold">Make your profile easy to review</h2>
              <p className="mt-2 text-sm leading-6 text-copy-muted">Add your university, skills, projects, and availability. Recruiters receive only the public profile summary with your application.</p>
              <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href="/dashboard/profile">Improve your profile <FiArrowUpRight aria-hidden="true" /></Link>
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Looking for talent?</h2>
              <p className="mt-2 text-sm leading-6 text-copy-muted">Create your organisation profile to post an opportunity and shortlist public student profiles.</p>
              <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href="/recruiter">Open recruiter tools <FiArrowUpRight aria-hidden="true" /></Link>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}

function activeQueryOrType(query, type) {
  return Boolean(query || type);
}
