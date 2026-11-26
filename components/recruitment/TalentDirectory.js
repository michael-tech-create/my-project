"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiArrowUpRight, FiBookmark, FiSearch, FiUser } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

export default function TalentDirectory({ currentUserId }) {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQuery] = useState("");
  const [university, setUniversity] = useState("");
  const [skill, setSkill] = useState("");
  const [availability, setAvailability] = useState("");
  const [activeFilters, setActiveFilters] = useState({ query: "", university: "", skill: "", availability: "" });
  const [isRecruiter, setIsRecruiter] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadCandidates = useCallback(async ({ append = false, nextCursor = "" } = {}) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (activeFilters.query) params.set("q", activeFilters.query);
      if (activeFilters.university) params.set("university", activeFilters.university);
      if (activeFilters.skill) params.set("skill", activeFilters.skill);
      if (activeFilters.availability) params.set("availability", activeFilters.availability);
      if (nextCursor) params.set("cursor", nextCursor);
      const payload = await readPayload(await fetch(`/api/talent?${params}`, { cache: "no-store" }));
      setCandidates((current) => append ? [...current, ...payload.candidates] : payload.candidates);
      setCursor(payload.nextCursor);
      setHasMore(payload.hasMore);
    } catch (loadError) {
      setError(loadError.message || "Student profiles could not be loaded.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeFilters]);

  useEffect(() => { loadCandidates(); }, [loadCandidates]);

  useEffect(() => {
    if (!currentUserId) return;
    fetch("/api/profile", { cache: "no-store" })
      .then(readPayload)
      .then((payload) => setIsRecruiter(payload.profile.capabilities?.recruiter === true))
      .catch(() => setIsRecruiter(false));
  }, [currentUserId]);

  function search(event) {
    event.preventDefault();
    setActiveFilters({ query: query.trim(), university: university.trim(), skill: skill.trim(), availability });
  }

  async function saveCandidate(candidate) {
    setError("");
    try {
      const response = await fetch("/api/shortlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: candidate.id }),
      });
      const payload = await readPayload(response);
      setNotice(payload.alreadySaved ? `${candidate.name} is already on your shortlist.` : `${candidate.name} was added to your shortlist.`);
    } catch (saveError) {
      setError(saveError.message || "The candidate could not be saved.");
    }
  }

  return (
    <main className="min-h-[75vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Campus talent</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Meet student builders</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-copy-muted">Explore public student profiles by skills, campus, and the work they share.</p></div>
          <Button href="/recruiter" variant="secondary">Recruiter tools <FiArrowUpRight aria-hidden="true" /></Button>
        </header>
        <Card className="p-4 sm:p-5">
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_11rem_auto]" onSubmit={search}>
            <TextField aria-label="Search names, skills, or experience" onChange={(event) => setQuery(event.target.value)} placeholder="Name, skill, or experience" value={query} />
            <TextField aria-label="Filter by university" onChange={(event) => setUniversity(event.target.value)} placeholder="University or campus" value={university} />
            <TextField aria-label="Filter by skill" onChange={(event) => setSkill(event.target.value)} placeholder="Skill" value={skill} />
            <label className="block"><span className="sr-only">Filter by availability</span><select className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-copy" onChange={(event) => setAvailability(event.target.value)} value={availability}><option value="">Any availability</option><option value="available">Available</option><option value="busy">Busy</option><option value="unavailable">Unavailable</option></select></label>
            <Button type="submit"><FiSearch aria-hidden="true" /> Search</Button>
          </form>
        </Card>
        {notice ? <div className="mt-5 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">{notice}</div> : null}
        {error ? <div className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}
        <section aria-label="Public student profiles" className="mt-7">
          <div className="mb-4 flex items-baseline justify-between"><h2 className="text-xl font-semibold">Student profiles</h2><span className="text-xs text-copy-muted">{loading ? "Loading…" : `${candidates.length} shown`}</span></div>
          {loading ? <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" role="status" /> : candidates.length ? (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {candidates.map((candidate) => (
                  <Card className="flex h-full flex-col p-5" key={candidate.id}>
                    <div className="flex items-start gap-3">
                      {candidate.image ? <Image alt="" className="size-12 rounded-2xl object-cover" height={48} src={candidate.image} unoptimized width={48} /> : <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-lg font-bold text-brand">{candidate.name.slice(0, 1).toUpperCase()}</span>}
                      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{candidate.name}</p><p className="truncate text-xs text-brand">@{candidate.username}</p>{candidate.headline ? <p className="mt-1 line-clamp-2 text-sm text-copy-muted">{candidate.headline}</p> : null}</div>
                    </div>
                    {(candidate.university || candidate.department) ? <p className="mt-4 text-xs text-copy-muted">{[candidate.department, candidate.university].filter(Boolean).join(" · ")}</p> : null}
                    {candidate.bio ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-copy-muted">{candidate.bio}</p> : null}
                    {candidate.skills.length ? <div className="mt-4 flex flex-wrap gap-2">{candidate.skills.slice(0, 6).map((item) => <span className="rounded-full border border-line bg-page px-2.5 py-1 text-xs text-copy-muted" key={item}>{item}</span>)}</div> : null}
                    <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
                      <Button className="flex-1" href={`/u/${encodeURIComponent(candidate.username)}`} size="small" variant="secondary">View profile <FiArrowUpRight aria-hidden="true" /></Button>
                      {isRecruiter ? <Button aria-label={`Save ${candidate.name} to shortlist`} onClick={() => saveCandidate(candidate)} size="small"><FiBookmark aria-hidden="true" /></Button> : null}
                    </div>
                  </Card>
                ))}
              </div>
              {hasMore ? <div className="mt-6 text-center"><Button disabled={loadingMore} onClick={() => loadCandidates({ append: true, nextCursor: cursor })} variant="secondary">{loadingMore ? "Loading…" : "Load more profiles"}</Button></div> : null}
            </>
          ) : <Card><EmptyState description="Students appear here after they choose a public username on their profile." icon={<FiUser aria-hidden="true" />} title="No matching student profiles" /></Card>}
        </section>
        {!currentUserId || !isRecruiter ? <p className="mt-6 text-center text-sm text-copy-muted">Recruiters can save candidates to a private shortlist. <Link className="font-semibold text-brand hover:underline" href="/recruiter">Enable recruiter tools</Link></p> : null}
      </div>
    </main>
  );
}
