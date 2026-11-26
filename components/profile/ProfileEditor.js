"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiArrowUpRight, FiCheck, FiExternalLink } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextField } from "@/components/ui/TextField";

export default function ProfileEditor({ logoutAction, user }) {
  const [profile, setProfile] = useState(null);
  const [skillsInput, setSkillsInput] = useState("");
  const [interestsInput, setInterestsInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile", { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Your profile could not be loaded.");
        setProfile(payload.profile);
        setSkillsInput((payload.profile.skills || []).join(", "));
        setInterestsInput((payload.profile.interests || []).join(", "));
      } catch (loadError) {
        if (loadError.name === "AbortError") return;
        setError(loadError.message || "Your profile could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadProfile();
    return () => controller.abort();
  }, []);

  function updateField(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
    setSuccess("");
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: profile.username,
          headline: profile.headline,
          bio: profile.bio,
          university: profile.university,
          department: profile.department,
          skills: skillsInput.split(",").map((skill) => skill.trim()).filter(Boolean),
          interests: interestsInput.split(",").map((interest) => interest.trim()).filter(Boolean),
          availability: profile.availability,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Your profile could not be saved.");
      setProfile(payload.profile);
      setSuccess("Your profile has been saved.");
    } catch (saveError) {
      setError(saveError.message || "Your profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const profileCompletion = profile?.profileCompletion ?? 0;

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Personal account</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your professional profile</h1>
            <p className="mt-2 text-sm leading-6 text-copy-muted">Keep your skills and campus details current.</p>
          </div>
          <form action={logoutAction}>
            <Button className="w-full sm:w-auto" type="submit" variant="secondary">
              Log out
            </Button>
          </form>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[0.72fr_1.28fr]">
          <Card className="h-fit p-6">
            <div className="flex items-center gap-4">
              {user.image ? (
                <Image
                  alt=""
                  className="size-14 rounded-full object-cover"
                  height={56}
                  src={user.image}
                  width={56}
                />
              ) : (
                <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-xl font-bold text-brand">
                  {(user.name || user.email || "S").slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold">{user.name || "Campus SkillHub member"}</p>
                <p className="truncate text-sm text-copy-muted">{user.email}</p>
              </div>
            </div>

            <div className="mt-7">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Profile completion</span>
                <span className="font-bold text-brand">{profileCompletion}%</span>
              </div>
              <div
                aria-label={`Profile ${profileCompletion}% complete`}
                className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={profileCompletion}
              >
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${profileCompletion}%` }} />
              </div>
              {profile?.username ? (
                <Link
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:text-brand-strong"
                  href={`/u/${profile.username}`}
                >
                  View public profile <FiExternalLink aria-hidden="true" />
                </Link>
              ) : (
                <p className="mt-5 text-sm leading-6 text-copy-muted">Choose a username to create your public profile link.</p>
              )}
            </div>
          </Card>

          <Card className="p-5 sm:p-7">
            {loading ? (
              <p className="py-12 text-center text-sm text-copy-muted" role="status">Loading your profile…</p>
            ) : error && !profile ? (
              <div className="py-10 text-center">
                <p className="font-semibold">Profile setup is unavailable</p>
                <p className="mt-2 text-sm text-copy-muted">{error}</p>
              </div>
            ) : profile ? (
              <form className="space-y-5" onSubmit={handleSave}>
                <div>
                  <h2 className="text-xl font-semibold">Profile details</h2>
                  <p className="mt-1 text-sm text-copy-muted">Your email is kept private and is managed by sign-in.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    autoComplete="nickname"
                    hint="3–24 lowercase letters, numbers, or underscores."
                    id="profile-username"
                    label="Username"
                    maxLength={24}
                    onChange={(event) => updateField("username", event.target.value)}
                    placeholder="yourname"
                    value={profile.username || ""}
                  />
                  <TextField
                    autoComplete="organization"
                    id="profile-university"
                    label="University"
                    maxLength={120}
                    onChange={(event) => updateField("university", event.target.value)}
                    placeholder="Your university"
                    value={profile.university || ""}
                  />
                  <TextField
                    id="profile-headline"
                    label="Professional headline"
                    maxLength={100}
                    onChange={(event) => updateField("headline", event.target.value)}
                    placeholder="What do you do?"
                    value={profile.headline || ""}
                  />
                  <TextField
                    id="profile-department"
                    label="Department"
                    maxLength={120}
                    onChange={(event) => updateField("department", event.target.value)}
                    placeholder="Department or programme"
                    value={profile.department || ""}
                  />
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">About</span>
                  <textarea
                    className="min-h-32 w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm text-copy outline-none transition placeholder:text-copy-muted focus:border-brand focus:ring-4 focus:ring-brand/10"
                    maxLength={800}
                    onChange={(event) => updateField("bio", event.target.value)}
                    placeholder="Share a little about your interests and the work you enjoy."
                    value={profile.bio || ""}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    hint="Separate skills with commas."
                    id="profile-skills"
                    label="Skills"
                    maxLength={1500}
                    onChange={(event) => setSkillsInput(event.target.value)}
                    placeholder="Design, tutoring, React"
                    value={skillsInput}
                  />
                  <TextField
                    hint="Separate interests with commas."
                    id="profile-interests"
                    label="Interests"
                    maxLength={1000}
                    onChange={(event) => setInterestsInput(event.target.value)}
                    placeholder="Startups, writing, research"
                    value={interestsInput}
                  />
                </div>

                <label className="block max-w-xs">
                  <span className="mb-2 block text-sm font-semibold">Availability</span>
                  <select
                    className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-copy outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                    onChange={(event) => updateField("availability", event.target.value)}
                    value={profile.availability || "unavailable"}
                  >
                    <option value="available">Available for work</option>
                    <option value="busy">Busy</option>
                    <option value="unavailable">Not available</option>
                  </select>
                </label>

                {error ? <p className="text-sm text-red-600" role="alert">{error}</p> : null}
                {success ? (
                  <p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300" role="status">
                    <FiCheck aria-hidden="true" /> {success}
                  </p>
                ) : null}

                <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <Button disabled={saving} type="submit">
                    {saving ? "Saving…" : "Save profile"}
                  </Button>
                  <Link className="inline-flex items-center gap-2 text-sm font-semibold text-copy-muted hover:text-brand" href="/dashboard">
                    Provider dashboard <FiArrowUpRight aria-hidden="true" />
                  </Link>
                </div>
              </form>
            ) : null}
          </Card>
        </div>
      </div>
    </main>
  );
}
