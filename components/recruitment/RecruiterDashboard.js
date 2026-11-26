"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowUpRight, FiBriefcase, FiCalendar, FiCheck, FiPlus, FiUsers, FiX } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

const statusLabels = {
  submitted: "Submitted",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  interview_scheduled: "Interview scheduled",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const blankCompany = { name: "", description: "", website: "", logoUrl: "", campus: "" };
const blankJob = { title: "", type: "job", description: "", campus: "", location: "", compensation: "", skills: "" };

export default function RecruiterDashboard() {
  const [company, setCompany] = useState(null);
  const [companyDraft, setCompanyDraft] = useState(blankCompany);
  const [jobDraft, setJobDraft] = useState(blankJob);
  const [jobs, setJobs] = useState([]);
  const [shortlist, setShortlist] = useState([]);
  const [applicationsByJob, setApplicationsByJob] = useState({});
  const [interviewForms, setInterviewForms] = useState({});
  const [recruiterEnabled, setRecruiterEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enabling, setEnabling] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const profilePayload = await readPayload(await fetch("/api/profile", { cache: "no-store" }));
      const enabled = profilePayload.profile.capabilities?.recruiter === true;
      setRecruiterEnabled(enabled);
      if (!enabled) return;
      const [companyPayload, jobsPayload, shortlistPayload] = await Promise.all([
        readPayload(await fetch("/api/companies?mine=true", { cache: "no-store" })),
        readPayload(await fetch("/api/jobs?mine=true&limit=30", { cache: "no-store" })),
        readPayload(await fetch("/api/shortlists", { cache: "no-store" })),
      ]);
      const savedCompany = companyPayload.companies[0] || null;
      setCompany(savedCompany);
      setCompanyDraft(savedCompany ? {
        name: savedCompany.name,
        description: savedCompany.description,
        website: savedCompany.website,
        logoUrl: savedCompany.logoUrl,
        campus: savedCompany.campus,
      } : blankCompany);
      setJobs(jobsPayload.jobs);
      setShortlist(shortlistPayload.candidates);
    } catch (loadError) {
      setError(loadError.message || "Recruiter tools could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  async function enableRecruiter() {
    setEnabling(true);
    setError("");
    try {
      await readPayload(await fetch("/api/profile/capabilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability: "recruiter" }),
      }));
      setNotice("Recruiter tools are enabled on your account.");
      await loadDashboard();
    } catch (enableError) {
      setError(enableError.message || "Recruiter tools could not be enabled.");
    } finally {
      setEnabling(false);
    }
  }

  async function saveCompany(event) {
    event.preventDefault();
    setSavingCompany(true);
    setError("");
    try {
      const response = await fetch(company ? `/api/companies/${encodeURIComponent(company.id)}` : "/api/companies", {
        method: company ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(companyDraft),
      });
      const payload = await readPayload(response);
      setCompany(payload.company);
      setNotice("Company profile saved.");
    } catch (saveError) {
      setError(saveError.message || "Company profile could not be saved.");
    } finally {
      setSavingCompany(false);
    }
  }

  async function publishJob(event) {
    event.preventDefault();
    if (!company) return;
    setSavingJob(true);
    setError("");
    try {
      const payload = await readPayload(await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...jobDraft, companyId: company.id, skills: jobDraft.skills.split(",").map((skill) => skill.trim()).filter(Boolean) }),
      }));
      setJobs((current) => [payload.job, ...current]);
      setJobDraft(blankJob);
      setNotice("Opportunity published.");
    } catch (publishError) {
      setError(publishError.message || "The opportunity could not be published.");
    } finally {
      setSavingJob(false);
    }
  }

  async function updateJob(job, status) {
    try {
      await readPayload(await fetch(`/api/jobs/${encodeURIComponent(job.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }));
      setJobs((current) => current.map((item) => item.id === job.id ? { ...item, status } : item));
    } catch (updateError) {
      setError(updateError.message || "The opportunity could not be updated.");
    }
  }

  async function loadApplications(jobId) {
    setError("");
    try {
      const payload = await readPayload(await fetch(`/api/jobs/${encodeURIComponent(jobId)}/applications`, { cache: "no-store" }));
      setApplicationsByJob((current) => ({ ...current, [jobId]: payload.applications }));
    } catch (loadError) {
      setError(loadError.message || "Applications could not be loaded.");
    }
  }

  async function changeApplication(application, status) {
    try {
      const payload = await readPayload(await fetch(`/api/applications/${encodeURIComponent(application.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }));
      setApplicationsByJob((current) => ({
        ...current,
        [application.jobId]: (current[application.jobId] || []).map((item) => item.id === application.id ? payload.application : item),
      }));
      setNotice(`Application status changed to ${statusLabels[status]}.`);
    } catch (updateError) {
      setError(updateError.message || "The application status could not be updated.");
    }
  }

  async function shortlistCandidate(application) {
    try {
      const payload = await readPayload(await fetch("/api/shortlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: application.studentId, companyId: company?.id || "" }),
      }));
      setNotice(payload.alreadySaved ? "This student is already on your shortlist." : "Student added to your shortlist.");
      const refreshed = await readPayload(await fetch("/api/shortlists", { cache: "no-store" }));
      setShortlist(refreshed.candidates);
    } catch (saveError) {
      setError(saveError.message || "The student could not be shortlisted.");
    }
  }

  async function removeShortlist(studentId) {
    try {
      await readPayload(await fetch(`/api/shortlists/${encodeURIComponent(studentId)}`, { method: "DELETE" }));
      setShortlist((current) => current.filter((item) => item.id !== studentId));
    } catch (removeError) {
      setError(removeError.message || "The student could not be removed from your shortlist.");
    }
  }

  async function scheduleInterview(event, application) {
    event.preventDefault();
    const form = interviewForms[application.id] || {};
    try {
      const payload = await readPayload(await fetch(`/api/applications/${encodeURIComponent(application.id)}/interviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : "",
          meetingType: form.meetingType || "video",
          location: form.location || "",
          note: form.note || "",
        }),
      }));
      setApplicationsByJob((current) => ({
        ...current,
        [application.jobId]: (current[application.jobId] || []).map((item) => item.id === application.id ? { ...item, status: "interview_scheduled" } : item),
      }));
      setNotice(`Interview scheduled for ${new Date(payload.interview.scheduledAt).toLocaleString()}.`);
    } catch (scheduleError) {
      setError(scheduleError.message || "The interview could not be scheduled.");
    }
  }

  function updateInterviewForm(applicationId, field, value) {
    setInterviewForms((current) => ({ ...current, [applicationId]: { ...current[applicationId], [field]: value } }));
  }

  if (loading) return <main className="min-h-[70vh] bg-page px-4 py-12 text-copy"><div className="mx-auto h-72 max-w-5xl animate-pulse rounded-3xl border border-line bg-surface" role="status" /></main>;

  return (
    <main className="min-h-[75vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Organisation workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Recruiter dashboard</h1><p className="mt-2 text-sm text-copy-muted">Manage your company, opportunities, applications, and candidate shortlist.</p></div><Button href="/talent" variant="secondary">Browse student talent <FiUsers aria-hidden="true" /></Button></header>
        {notice ? <div className="mb-5 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">{notice}</div> : null}
        {error ? <div className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}

        {!recruiterEnabled ? (
          <Card className="mx-auto max-w-2xl p-7 text-center sm:p-10">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-2xl text-brand"><FiBriefcase aria-hidden="true" /></span>
            <h2 className="mt-5 text-2xl font-semibold">Recruit with your existing account</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-copy-muted">Enable recruiter tools on your account to create an organisation profile, publish roles, review applications, and keep a private shortlist.</p>
            <Button className="mt-6" disabled={enabling} onClick={enableRecruiter}>{enabling ? "Enabling…" : "Enable recruiter tools"}</Button>
          </Card>
        ) : (
          <div className="grid items-start gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-6">
              <Card className="p-5 sm:p-6">
                <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Company profile</p><h2 className="mt-1 text-xl font-semibold">{company ? "Your organisation" : "Introduce your organisation"}</h2></div>
                <form className="space-y-4" onSubmit={saveCompany}>
                  <TextField label="Company or organisation name" maxLength={100} onChange={(event) => setCompanyDraft((current) => ({ ...current, name: event.target.value }))} required value={companyDraft.name} />
                  <label className="block"><span className="mb-2 block text-sm font-semibold">Description</span><textarea className="min-h-28 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-6 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" maxLength={2000} minLength={20} onChange={(event) => setCompanyDraft((current) => ({ ...current, description: event.target.value }))} required value={companyDraft.description} /></label>
                  <div className="grid gap-3 sm:grid-cols-2"><TextField label="Website (optional)" onChange={(event) => setCompanyDraft((current) => ({ ...current, website: event.target.value }))} placeholder="https://example.com" type="url" value={companyDraft.website} /><TextField label="Campus or location" maxLength={120} onChange={(event) => setCompanyDraft((current) => ({ ...current, campus: event.target.value }))} value={companyDraft.campus} /></div>
                  <TextField label="Logo URL (optional)" onChange={(event) => setCompanyDraft((current) => ({ ...current, logoUrl: event.target.value }))} placeholder="https://…" type="url" value={companyDraft.logoUrl} />
                  <Button disabled={savingCompany} type="submit">{savingCompany ? "Saving…" : company ? "Save company profile" : "Create company profile"}</Button>
                </form>
                {company ? <p className="mt-3 text-xs text-copy-muted">Verification status: {company.verificationStatus}. Verified badges are assigned by platform staff.</p> : null}
              </Card>

              {company ? (
                <Card className="p-5 sm:p-6">
                  <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">New opportunity</p><h2 className="mt-1 text-xl font-semibold">Publish a role</h2></div>
                  <form className="space-y-4" onSubmit={publishJob}>
                    <TextField label="Role title" maxLength={120} minLength={5} onChange={(event) => setJobDraft((current) => ({ ...current, title: event.target.value }))} required value={jobDraft.title} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block"><span className="mb-2 block text-sm font-semibold">Opportunity type</span><select className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm" onChange={(event) => setJobDraft((current) => ({ ...current, type: event.target.value }))} value={jobDraft.type}><option value="job">Job</option><option value="internship">Internship</option><option value="freelance">Freelance</option></select></label>
                      <TextField label="Location or work mode" maxLength={160} onChange={(event) => setJobDraft((current) => ({ ...current, location: event.target.value }))} placeholder="Remote, Lagos, hybrid…" value={jobDraft.location} />
                    </div>
                    <label className="block"><span className="mb-2 block text-sm font-semibold">Opportunity description</span><textarea className="min-h-36 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-6 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" maxLength={6000} minLength={30} onChange={(event) => setJobDraft((current) => ({ ...current, description: event.target.value }))} required value={jobDraft.description} /></label>
                    <div className="grid gap-3 sm:grid-cols-2"><TextField label="Campus (optional)" maxLength={120} onChange={(event) => setJobDraft((current) => ({ ...current, campus: event.target.value }))} value={jobDraft.campus} /><TextField label="Compensation (optional)" maxLength={120} onChange={(event) => setJobDraft((current) => ({ ...current, compensation: event.target.value }))} placeholder="Enter a clear range or terms" value={jobDraft.compensation} /></div>
                    <TextField hint="Separate skills with commas." label="Skills" maxLength={500} onChange={(event) => setJobDraft((current) => ({ ...current, skills: event.target.value }))} placeholder="Design, research, React" value={jobDraft.skills} />
                    <Button disabled={savingJob} type="submit"><FiPlus aria-hidden="true" />{savingJob ? "Publishing…" : "Publish opportunity"}</Button>
                  </form>
                </Card>
              ) : null}
            </div>

            <div className="space-y-6">
              {company ? (
                <Card className="p-5 sm:p-6">
                  <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Your listings</p><h2 className="mt-1 text-xl font-semibold">Opportunities</h2></div><Link className="text-sm font-semibold text-brand hover:underline" href="/opportunities">Public board <FiArrowUpRight aria-hidden="true" /></Link></div>
                  {jobs.length ? <div className="mt-5 space-y-3">{jobs.map((job) => (
                    <details className="rounded-2xl border border-line bg-page p-4" key={job.id} onToggle={(event) => { if (event.currentTarget.open && !applicationsByJob[job.id]) loadApplications(job.id); }}>
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-3"><span><span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">{job.type} · {job.status}</span><span className="mt-1 block font-semibold">{job.title}</span></span><span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-copy-muted"><FiArrowUpRight aria-hidden="true" /></span></summary>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-copy-muted">{job.description}</p>
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                        <Button onClick={() => updateJob(job, job.status === "open" ? "paused" : "open")} size="small" variant="secondary">{job.status === "open" ? "Pause listing" : "Reopen listing"}</Button>
                        {job.status !== "closed" ? <Button onClick={() => updateJob(job, "closed")} size="small" variant="secondary">Close role</Button> : null}
                        <span className="ml-auto self-center text-xs text-copy-muted">{applicationsByJob[job.id]?.length ?? "—"} applications</span>
                      </div>
                      {applicationsByJob[job.id] ? (
                        <div className="mt-4 space-y-3">
                          {applicationsByJob[job.id].length ? applicationsByJob[job.id].map((application) => (
                            <div className="rounded-xl border border-line bg-surface p-4" key={application.id}>
                              <div className="flex flex-wrap items-start justify-between gap-3"><div><Link className="font-semibold text-brand hover:underline" href={application.applicant.username ? `/u/${encodeURIComponent(application.applicant.username)}` : "/talent"}>{application.applicant.name}</Link><p className="mt-1 text-xs text-copy-muted">{[application.applicant.headline, application.applicant.department, application.applicant.university].filter(Boolean).join(" · ")}</p></div><span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{statusLabels[application.status] || application.status}</span></div>
                              {application.applicant.skills.length ? <p className="mt-2 text-xs text-copy-muted">Skills: {application.applicant.skills.join(", ")}</p> : null}
                              <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{application.proposal}</p>
                              <div className="mt-3 flex flex-wrap gap-2">
                                {application.status === "submitted" ? <Button onClick={() => changeApplication(application, "under_review")} size="small" variant="secondary">Mark in review</Button> : null}
                                {["submitted", "under_review"].includes(application.status) ? <Button onClick={() => changeApplication(application, "shortlisted")} size="small" variant="secondary">Shortlist</Button> : null}
                                {!["accepted", "rejected", "withdrawn"].includes(application.status) ? <Button onClick={() => shortlistCandidate(application)} size="small" variant="secondary"><FiCheck aria-hidden="true" /> Save candidate</Button> : null}
                                {["submitted", "under_review", "shortlisted"].includes(application.status) ? <details className="basis-full rounded-xl border border-line bg-page p-3"><summary className="cursor-pointer text-sm font-semibold">Schedule an interview</summary><form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => scheduleInterview(event, application)}>
                                  <label className="text-xs font-semibold">Date and time<input className="mt-1 min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal" min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} onChange={(event) => updateInterviewForm(application.id, "scheduledAt", event.target.value)} required type="datetime-local" value={interviewForms[application.id]?.scheduledAt || ""} /></label>
                                  <label className="text-xs font-semibold">Meeting format<select className="mt-1 min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal" onChange={(event) => updateInterviewForm(application.id, "meetingType", event.target.value)} value={interviewForms[application.id]?.meetingType || "video"}><option value="video">Video (planned)</option><option value="voice">Voice (planned)</option><option value="onsite">Onsite</option></select></label>
                                  {interviewForms[application.id]?.meetingType === "onsite" ? <TextField aria-label="Interview location" onChange={(event) => updateInterviewForm(application.id, "location", event.target.value)} placeholder="Interview location" required value={interviewForms[application.id]?.location || ""} /> : null}
                                  <div className="sm:col-span-2"><TextField aria-label="Interview note" maxLength={1000} onChange={(event) => updateInterviewForm(application.id, "note", event.target.value)} placeholder="Optional note for the student" value={interviewForms[application.id]?.note || ""} /></div>
                                  <p className="text-xs leading-5 text-copy-muted sm:col-span-2">This records the schedule. Live voice/video rooms are not connected yet.</p>
                                  <Button className="sm:col-span-2" size="small" type="submit"><FiCalendar aria-hidden="true" />Save interview time</Button>
                                </form></details> : null}
                              </div>
                            </div>
                          )) : <p className="rounded-xl bg-surface p-4 text-sm text-copy-muted">No applications for this opportunity yet.</p>}
                        </div>
                      ) : null}
                    </details>
                  ))}</div> : <Card className="mt-5 bg-page"><EmptyState description="Publish your first role to start receiving applications." icon={<FiBriefcase aria-hidden="true" />} title="No listings yet" /></Card>}
                </Card>
              ) : <Card><EmptyState description="Create an organisation profile before publishing opportunities." icon={<FiBriefcase aria-hidden="true" />} title="Company profile needed" /></Card>}

              <Card className="p-5 sm:p-6">
                <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Private to your account</p><h2 className="mt-1 text-xl font-semibold">Candidate shortlist</h2></div>
                {shortlist.length ? <div className="mt-4 space-y-3">{shortlist.map((entry) => (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-page p-3" key={entry.id}>
                    <div className="min-w-0 flex-1"><Link className="truncate font-semibold text-brand hover:underline" href={entry.profile?.username ? `/u/${encodeURIComponent(entry.profile.username)}` : "/talent"}>{entry.profile?.name || "Student profile"}</Link><p className="truncate text-xs text-copy-muted">{entry.profile?.skills?.slice(0, 4).join(" · ")}</p></div>
                    <button aria-label={`Remove ${entry.profile?.name || "candidate"} from shortlist`} className="grid size-9 place-items-center rounded-full text-copy-muted hover:bg-surface hover:text-copy" onClick={() => removeShortlist(entry.id)} type="button"><FiX aria-hidden="true" /></button>
                  </div>
                ))}</div> : <p className="mt-4 text-sm leading-6 text-copy-muted">Save public profiles from the talent directory or from an application to review them here.</p>}
                <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href="/talent">Discover student profiles <FiArrowUpRight aria-hidden="true" /></Link>
              </Card>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
