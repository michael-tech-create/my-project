"use client";

import { useCallback, useEffect, useState } from "react";
import { FiArrowUpRight, FiBriefcase, FiClock } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

const labels = {
  submitted: "Submitted",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  interview_scheduled: "Interview scheduled",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export default function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await readPayload(await fetch("/api/applications", { cache: "no-store" }));
      setApplications(payload.applications);
      const scheduled = payload.applications.filter(({ application }) => application.status === "interview_scheduled");
      const interviewPayloads = await Promise.all(scheduled.map(async ({ application }) => {
        try {
          const result = await readPayload(await fetch(`/api/applications/${encodeURIComponent(application.id)}/interviews`, { cache: "no-store" }));
          return [application.id, result.interviews];
        } catch {
          return [application.id, []];
        }
      }));
      setInterviews(Object.fromEntries(interviewPayloads));
    } catch (loadError) {
      setError(loadError.message || "Your applications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function withdraw(application) {
    try {
      const payload = await readPayload(await fetch(`/api/applications/${encodeURIComponent(application.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "withdrawn" }),
      }));
      setApplications((current) => current.map((item) => item.application.id === application.id
        ? { ...item, application: payload.application }
        : item));
      setNotice("Application withdrawn.");
    } catch (withdrawError) {
      setError(withdrawError.message || "The application could not be withdrawn.");
    }
  }

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Student dashboard</p><h1 className="mt-2 text-3xl font-semibold">My applications</h1><p className="mt-2 text-sm text-copy-muted">Track updates from recruiters about opportunities you applied to.</p></div><Button href="/opportunities" variant="secondary">Browse opportunities <FiArrowUpRight aria-hidden="true" /></Button></header>
        {notice ? <div className="mb-5 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">{notice}</div> : null}
        {error ? <div className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}
        {loading ? <div className="h-56 animate-pulse rounded-2xl border border-line bg-surface" role="status" /> : applications.length ? (
          <div className="space-y-4">{applications.map(({ application, job }) => (
            <Card className="p-5 sm:p-6" key={application.id}>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><FiBriefcase aria-hidden="true" /></span><div><p className="text-xs text-copy-muted">{job?.company?.name || "Organisation"}</p><h2 className="mt-1 text-lg font-semibold">{job?.title || "Opportunity no longer available"}</h2><p className="mt-1 text-xs text-copy-muted">{job?.type || "Opportunity"}{job?.location ? ` · ${job.location}` : ""}</p></div></div>
                <span className="inline-flex items-center gap-2 self-start rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand"><FiClock aria-hidden="true" />{labels[application.status] || application.status}</span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-copy-muted">{application.proposal}</p>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                {job?.status === "open" ? <Button href="/opportunities" size="small" variant="secondary">View open roles <FiArrowUpRight aria-hidden="true" /></Button> : null}
                {!['accepted', 'rejected', 'withdrawn'].includes(application.status) ? <Button onClick={() => withdraw(application)} size="small" variant="quiet">Withdraw application</Button> : null}
              </div>
              {interviews[application.id]?.length ? <div className="mt-4 space-y-2 rounded-xl bg-page p-4">{interviews[application.id].map((interview) => (
                <div className="text-sm" key={interview.id}><p className="font-semibold">Interview scheduled for {new Date(interview.scheduledAt).toLocaleString()}</p><p className="mt-1 text-xs text-copy-muted">{interview.meetingType === "onsite" ? `Onsite${interview.location ? ` · ${interview.location}` : ""}` : `${interview.meetingType} interview (room details will be provided when calling is configured)`}</p>{interview.note ? <p className="mt-2 text-copy-muted">{interview.note}</p> : null}</div>
              ))}</div> : null}
            </Card>
          ))}</div>
        ) : <Card><EmptyState action={<Button href="/opportunities">Explore opportunities</Button>} description="Applications you submit will appear here with their current status." icon={<FiBriefcase aria-hidden="true" />} title="No applications yet" /></Card>}
      </div>
    </main>
  );
}
