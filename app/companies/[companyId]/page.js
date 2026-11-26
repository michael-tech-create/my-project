import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowUpRight, FiBriefcase, FiMapPin } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { collections } from "@/lib/db/collections";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { serializeCompany, serializeJob } from "@/lib/recruitment/server";

export async function generateMetadata({ params }) {
  const { companyId } = await params;
  let db;
  try { db = getAdminFirestore(); } catch { return { title: "Company | Campus SkillHub" }; }
  if (!db) return { title: "Company | Campus SkillHub" };
  const snapshot = await db.collection(collections.companies).doc(companyId).get();
  return { title: snapshot.exists ? `${snapshot.data().name} | Campus SkillHub` : "Company | Campus SkillHub" };
}

export default async function CompanyPage({ params }) {
  const { companyId } = await params;
  let db;
  try { db = getAdminFirestore(); } catch { notFound(); }
  if (!db) notFound();
  const companySnapshot = await db.collection(collections.companies).doc(companyId).get();
  if (!companySnapshot.exists || companySnapshot.data().status === "removed") notFound();
  const company = serializeCompany(companySnapshot.id, companySnapshot.data());
  const jobsSnapshot = await db.collection(collections.jobs).where("companyId", "==", companyId).limit(30).get();
  const jobs = jobsSnapshot.docs
    .filter((doc) => doc.data().status === "open")
    .map((doc) => serializeJob(doc.id, doc.data(), { id: company.id, data: companySnapshot.data() }))
    .slice(0, 8);

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Card className="overflow-hidden">
          <div className="h-32 bg-gradient-to-br from-[#5146e5] via-[#7966ec] to-[#b58cf3] sm:h-44" />
          <div className="px-5 pb-7 sm:px-8">
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-brand">Recruiting organisation</p>
            <h1 className="mt-2 text-3xl font-semibold">{company.name}</h1>
            {company.campus ? <p className="mt-2 inline-flex items-center gap-2 text-sm text-copy-muted"><FiMapPin aria-hidden="true" />{company.campus}</p> : null}
            <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-copy-muted">{company.description}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {company.website ? <a className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href={company.website} rel="noreferrer" target="_blank">Organisation website <FiArrowUpRight aria-hidden="true" /></a> : null}
              <span className="rounded-full border border-line px-3 py-1 text-xs text-copy-muted">{company.verificationStatus === "verified" ? "Verified organisation" : "Unverified organisation"}</span>
            </div>
          </div>
        </Card>
        <section className="mt-9">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Open roles</p><h2 className="mt-2 text-2xl font-semibold">Opportunities at {company.name}</h2></div>
            <Button href="/opportunities" variant="secondary">Browse all opportunities <FiArrowUpRight aria-hidden="true" /></Button>
          </div>
          {jobs.length ? <div className="mt-5 space-y-3">{jobs.map((job) => (
            <Card className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center" key={job.id}>
              <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">{job.type}</p><h3 className="mt-1 text-lg font-semibold">{job.title}</h3><p className="mt-1 line-clamp-2 text-sm text-copy-muted">{job.description}</p></div>
              <Link className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:border-brand/40 hover:bg-brand-soft" href="/opportunities">View roles <FiBriefcase aria-hidden="true" /></Link>
            </Card>
          ))}</div> : <Card className="mt-5 p-6 text-sm text-copy-muted">There are no open roles from this organisation right now.</Card>}
        </section>
      </div>
    </main>
  );
}
