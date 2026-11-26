import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowUpRight } from "react-icons/fi";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { collections } from "@/lib/db/collections";
import { withServiceDefaults, withUserDefaults } from "@/lib/db/defaults";
import { getAdminFirestore } from "@/lib/firebase/admin";

export default async function PublicProfilePage({ params }) {
  const { username: rawUsername } = await params;
  const username = String(rawUsername || "").toLowerCase();
  if (!/^[a-z0-9][a-z0-9_]{2,23}$/.test(username)) notFound();

  let db;
  try {
    db = getAdminFirestore();
  } catch (error) {
    console.error("Public profile lookup could not connect to Firestore.", error);
    notFound();
  }
  if (!db) notFound();

  const usernameSnapshot = await db.collection(collections.usernames).doc(username).get();
  if (!usernameSnapshot.exists) notFound();

  const userId = usernameSnapshot.data()?.userId;
  if (typeof userId !== "string" || !userId) notFound();

  const userSnapshot = await db.collection(collections.users).doc(userId).get();
  if (!userSnapshot.exists) notFound();
  const profile = withUserDefaults(userSnapshot.data());
  if (profile.accountStatus !== "active" || profile.username !== username) notFound();

  let services = [];
  try {
    const serviceSnapshot = await db
      .collection(collections.services)
      .where("providerId", "==", userId)
      .limit(20)
      .get();
    services = serviceSnapshot.docs
      .map((document) => ({ id: document.id, ...withServiceDefaults(document.data()) }))
      .filter((service) => service.status === "active")
      .slice(0, 6);
  } catch (error) {
    console.error("Public profile services could not be loaded.", error);
  }

  let posts = [];
  try {
    const postSnapshot = await db.collection(collections.posts)
      .where("authorId", "==", userId)
      .orderBy("createdAt", "desc")
      .limit(10)
      .get();
    posts = postSnapshot.docs
      .filter((document) => document.data().visibility === "public" && document.data().status === "active")
      .slice(0, 6)
      .map((document) => ({ id: document.id, ...document.data() }));
  } catch (error) {
    console.error("Public profile posts could not be loaded.", error);
  }

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Card className="overflow-hidden">
          <div className="h-36 bg-gradient-to-br from-[#5146e5] via-[#7966ec] to-[#b58cf3] sm:h-48" />
          <div className="px-5 pb-7 sm:px-8">
            <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                {profile.image ? (
                  <Image
                    alt=""
                    className="size-24 rounded-3xl border-4 border-surface object-cover shadow-lg sm:size-28"
                    height={112}
                    src={profile.image}
                    width={112}
                  />
                ) : (
                  <span className="grid size-24 place-items-center rounded-3xl border-4 border-surface bg-brand-soft text-3xl font-bold text-brand shadow-lg sm:size-28">
                    {(profile.name || username).slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="pb-1">
                  <p className="text-sm font-medium text-brand">@{username}</p>
                  <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{profile.name || username}</h1>
                </div>
              </div>
              <Button href="/auth/login" variant="secondary">
                Join Campus SkillHub <FiArrowUpRight aria-hidden="true" />
              </Button>
            </div>

            {profile.headline ? <p className="mt-5 text-base font-medium">{profile.headline}</p> : null}
            {(profile.university || profile.department) ? (
              <p className="mt-2 text-sm text-copy-muted">
                {[profile.department, profile.university].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            {profile.bio ? <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-copy-muted">{profile.bio}</p> : null}
          </div>
        </Card>

        {profile.skills.length ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold">Skills</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-copy-muted" key={skill}>{skill}</span>
              ))}
            </div>
          </section>
        ) : null}

        {profile.projects.length ? (
          <section className="mt-8">
            <h2 className="text-xl font-semibold">Projects</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {profile.projects.slice(0, 12).map((project, index) => (
                <Card className="p-5" key={project.id || project.title || index}>
                  <h3 className="font-semibold">{project.title || "Project"}</h3>
                  {project.description ? <p className="mt-2 text-sm leading-6 text-copy-muted">{project.description}</p> : null}
                  {typeof project.url === "string" && project.url.startsWith("https://") ? (
                    <a className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand" href={project.url} rel="noreferrer" target="_blank">
                      View project <FiArrowUpRight aria-hidden="true" />
                    </a>
                  ) : null}
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mt-10">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Campus community</p>
              <h2 className="mt-2 text-2xl font-semibold">Posts by {profile.name || username}</h2>
            </div>
            <Link className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href={`/feed?author=${encodeURIComponent(userId)}`}>
              View all posts <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          {posts.length ? (
            <div className="mt-5 space-y-4">
              {posts.map((post) => (
                <Card className="p-5" key={post.id}>
                  {post.type === "project" && post.projectTitle ? <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Project showcase</p> : null}
                  {post.projectTitle ? <h3 className="mt-2 text-lg font-semibold">{post.projectTitle}</h3> : null}
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-copy-muted">{post.text}</p>
                  {post.projectUrl && post.projectUrl.startsWith("https://") ? (
                    <a className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand" href={post.projectUrl} rel="noreferrer" target="_blank">
                      View project <FiArrowUpRight aria-hidden="true" />
                    </a>
                  ) : null}
                  {Array.isArray(post.hashtags) && post.hashtags.length ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {post.hashtags.map((tag) => <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand" key={tag}>#{tag}</span>)}
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          ) : (
            <Card className="mt-5 p-6 text-sm text-copy-muted">No public posts yet.</Card>
          )}
        </section>

        {services.length ? (
          <section className="mt-10">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Services</p>
                <h2 className="mt-2 text-2xl font-semibold">Published by {profile.name || username}</h2>
              </div>
              <Link className="hidden items-center gap-2 text-sm font-semibold text-brand sm:flex" href="/#marketplace">
                Browse marketplace <FiArrowUpRight aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => (
                <Card className="p-5" key={service.id}>
                  <p className="text-xs font-semibold text-brand">{service.cat}</p>
                  <h3 className="mt-2 text-lg font-semibold">{service.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-copy-muted">{service.description}</p>
                </Card>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
