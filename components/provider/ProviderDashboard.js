"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiArrowUpRight,
  FiEdit2,
  FiPause,
  FiPlay,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

const categories = [
  "Tutoring",
  "Tech",
  "Catering",
  "Fashion",
  "Entertainment",
  "stylish haircut for men",
  "Beauty",
];
const packageNames = ["Basic", "Standard", "Premium"];

function makeBlankPackages(existingPackages = []) {
  return packageNames.map((name) => {
    const existing = existingPackages.find((item) => item.name === name);
    return {
      name,
      priceNGN: existing?.priceNGN?.toString() || "",
      deliveryDays: existing?.deliveryDays?.toString() || "",
      description: existing?.description || "",
    };
  });
}

function ServiceEditor({ initialService, onCancel, onSave, saving }) {
  const [draft, setDraft] = useState(() => ({
    title: initialService?.title || "",
    cat: initialService?.cat || categories[0],
    description: initialService?.description || "",
    packages: makeBlankPackages(initialService?.packages),
  }));

  useEffect(() => {
    setDraft({
      title: initialService?.title || "",
      cat: initialService?.cat || categories[0],
      description: initialService?.description || "",
      packages: makeBlankPackages(initialService?.packages),
    });
  }, [initialService]);

  function updatePackage(index, field, value) {
    setDraft((current) => ({
      ...current,
      packages: current.packages.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const packages = draft.packages
      .filter((item) => item.priceNGN.trim() || item.deliveryDays.trim())
      .map((item) => ({
        ...item,
        priceNGN: Number(item.priceNGN),
        deliveryDays: Number(item.deliveryDays),
      }));
    onSave({ title: draft.title, cat: draft.cat, description: draft.description, packages });
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="service-title"
          label="Service title"
          maxLength={90}
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
          placeholder="What service do you offer?"
          required
          value={draft.title}
        />
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Category</span>
          <select
            className="min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-copy outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
            onChange={(event) => setDraft((current) => ({ ...current, cat: event.target.value }))}
            value={draft.cat}
          >
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-semibold">Description</span>
        <textarea
          className="min-h-28 w-full resize-y rounded-xl border border-line bg-surface px-4 py-3 text-sm text-copy outline-none placeholder:text-copy-muted focus:border-brand focus:ring-4 focus:ring-brand/10"
          maxLength={1200}
          minLength={15}
          onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
          placeholder="Describe the service, who it helps, and what a customer receives."
          required
          value={draft.description}
        />
      </label>

      <fieldset>
        <legend className="text-sm font-semibold">Packages and delivery</legend>
        <p className="mt-1 text-xs text-copy-muted">Add one, two, or three packages. Prices are whole Nigerian naira.</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {draft.packages.map((item, index) => (
            <div className="rounded-2xl border border-line bg-page p-4" key={item.name}>
              <h3 className="text-sm font-semibold">{item.name}</h3>
              <div className="mt-3 space-y-3">
                <TextField
                  aria-label={`${item.name} package price in naira`}
                  min={100}
                  onChange={(event) => updatePackage(index, "priceNGN", event.target.value)}
                  placeholder="Price (NGN)"
                  step={1}
                  type="number"
                  value={item.priceNGN}
                />
                <TextField
                  aria-label={`${item.name} delivery time in days`}
                  min={1}
                  onChange={(event) => updatePackage(index, "deliveryDays", event.target.value)}
                  placeholder="Delivery days"
                  step={1}
                  type="number"
                  value={item.deliveryDays}
                />
                <TextField
                  aria-label={`${item.name} package description`}
                  maxLength={180}
                  onChange={(event) => updatePackage(index, "description", event.target.value)}
                  placeholder="Package summary (optional)"
                  value={item.description}
                />
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row">
        <Button disabled={saving} type="submit">
          <FiPlus aria-hidden="true" />
          {saving ? "Saving…" : initialService ? "Save changes" : "Publish service"}
        </Button>
        {initialService ? (
          <Button disabled={saving} onClick={onCancel} type="button" variant="secondary">Cancel</Button>
        ) : null}
      </div>
    </form>
  );
}

function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    currency: "NGN",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(amount);
}

export default function ProviderDashboard({ user }) {
  const [profile, setProfile] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enabling, setEnabling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const readJson = useCallback(async (response) => {
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
    return payload;
  }, []);

  const loadDashboard = useCallback(async (signal) => {
    setError("");
    const profileResponse = await fetch("/api/profile", { signal });
    const profilePayload = await readJson(profileResponse);
    setProfile(profilePayload.profile);

    if (profilePayload.profile.capabilities?.provider) {
      const serviceResponse = await fetch("/api/services?mine=true", { signal, cache: "no-store" });
      setServices(await readJson(serviceResponse));
    } else {
      setServices([]);
    }
  }, [readJson]);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal)
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          console.error("Provider dashboard could not be loaded.", loadError);
          setError(loadError.message || "The dashboard could not be loaded.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadDashboard]);

  const activeCount = useMemo(
    () => services.filter((service) => service.status === "active").length,
    [services]
  );

  async function enableProvider() {
    setEnabling(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/profile/capabilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability: "provider" }),
      });
      await readJson(response);
      const refreshedProfile = await readJson(await fetch("/api/profile"));
      setProfile(refreshedProfile.profile);
      setServices(await readJson(await fetch("/api/services?mine=true", { cache: "no-store" })));
      setNotice("Your provider tools are ready.");
    } catch (enableError) {
      setError(enableError.message || "Provider tools could not be enabled.");
    } finally {
      setEnabling(false);
    }
  }

  async function saveService(payload) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const editing = Boolean(editingService);
      const response = await fetch(
        editing ? `/api/services/${encodeURIComponent(editingService.id)}` : "/api/services",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await readJson(response);
      setServices((current) => editing
        ? current.map((service) => service.id === result.service.id ? result.service : service)
        : [result.service, ...current]);
      setEditingService(null);
      setNotice(editing ? "Service changes saved." : "Your service is published.");
    } catch (saveError) {
      setError(saveError.message || "The service could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(service) {
    setError("");
    setNotice("");
    try {
      const status = service.status === "active" ? "paused" : "active";
      const response = await fetch(`/api/services/${encodeURIComponent(service.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await readJson(response);
      setServices((current) => current.map((item) => item.id === service.id ? result.service : item));
    } catch (statusError) {
      setError(statusError.message || "The service status could not be changed.");
    }
  }

  async function deleteService(service) {
    if (!window.confirm(`Delete “${service.title}”? This cannot be undone.`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/services/${encodeURIComponent(service.id)}`, { method: "DELETE" });
      await readJson(response);
      setServices((current) => current.filter((item) => item.id !== service.id));
      if (editingService?.id === service.id) setEditingService(null);
      setNotice("Service deleted.");
    } catch (deleteError) {
      setError(deleteError.message || "The service could not be deleted.");
    }
  }

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Student dashboard</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Good to see you, {user.name || "there"}.</h1>
            <p className="mt-2 text-sm leading-6 text-copy-muted">Manage your services and keep your campus profile current.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button href="/feed" variant="secondary">Student feed</Button>
            <Button href="/dashboard/applications" variant="secondary">My applications</Button>
            <Button href="/opportunities" variant="secondary">Opportunities</Button>
            <Button href="/dashboard/profile" variant="secondary">Edit profile <FiArrowUpRight aria-hidden="true" /></Button>
          </div>
        </div>

        {error ? <p className="mt-6 rounded-xl border border-red-300/50 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-300/20 dark:bg-red-300/10 dark:text-red-200" role="alert">{error}</p> : null}
        {notice ? <p className="mt-6 rounded-xl border border-emerald-300/50 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-200" role="status">{notice}</p> : null}

        {loading ? (
          <Card className="mt-8 p-10 text-center text-sm text-copy-muted" role="status">Loading your dashboard…</Card>
        ) : profile?.capabilities?.provider ? (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Card className="p-5">
                <p className="text-sm text-copy-muted">Your services</p>
                <p className="mt-2 text-3xl font-semibold">{services.length}</p>
              </Card>
              <Card className="p-5">
                <p className="text-sm text-copy-muted">Published and active</p>
                <p className="mt-2 text-3xl font-semibold">{activeCount}</p>
              </Card>
              <Card className="p-5">
                <p className="text-sm text-copy-muted">Campus</p>
                <p className="mt-2 truncate text-lg font-semibold">{profile.university || "Add your university"}</p>
              </Card>
            </div>

            {editingService ? (
              <Card className="mt-8 p-5 sm:p-7">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Update listing</p>
                  <h2 className="mt-2 text-xl font-semibold">Edit {editingService.title}</h2>
                </div>
                <ServiceEditor
                  initialService={editingService}
                  onCancel={() => setEditingService(null)}
                  onSave={saveService}
                  saving={saving}
                />
              </Card>
            ) : (
              <Card className="mt-8 p-5 sm:p-7">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Provider tools</p>
                  <h2 className="mt-2 text-xl font-semibold">Publish a service</h2>
                  <p className="mt-1 text-sm text-copy-muted">Choose a clear category and set the package terms you can deliver.</p>
                </div>
                <ServiceEditor onSave={saveService} saving={saving} />
              </Card>
            )}

            <section className="mt-10">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Your storefront</p>
                  <h2 className="mt-2 text-2xl font-semibold">Manage your services</h2>
                </div>
                <Link className="hidden text-sm font-semibold text-brand hover:text-brand-strong sm:inline-flex sm:items-center sm:gap-2" href="/#marketplace">
                  View marketplace <FiArrowUpRight aria-hidden="true" />
                </Link>
              </div>

              {services.length ? (
                <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {services.map((service) => (
                    <Card className="p-5" key={service.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-brand">{service.cat}</p>
                          <h3 className="mt-2 text-lg font-semibold">{service.title}</h3>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${service.status === "active" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-300/10 dark:text-emerald-200" : "bg-surface-muted text-copy-muted"}`}>
                          {service.status === "active" ? "Active" : "Paused"}
                        </span>
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-copy-muted">{service.description}</p>
                      <div className="mt-4 space-y-2 border-t border-line pt-3">
                        {(service.packages || []).map((item) => (
                          <div className="flex items-center justify-between gap-3 text-sm" key={item.name}>
                            <span className="text-copy-muted">{item.name} · {item.deliveryDays} day{item.deliveryDays === 1 ? "" : "s"}</span>
                            <span className="font-semibold">{formatNaira(item.priceNGN)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                        <Button onClick={() => setEditingService(service)} size="small" variant="secondary">
                          <FiEdit2 aria-hidden="true" /> Edit
                        </Button>
                        <Button onClick={() => changeStatus(service)} size="small" variant="secondary">
                          {service.status === "active" ? <FiPause aria-hidden="true" /> : <FiPlay aria-hidden="true" />}
                          {service.status === "active" ? "Pause" : "Activate"}
                        </Button>
                        <Button className="text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-300/10" onClick={() => deleteService(service)} size="small" variant="quiet">
                          <FiTrash2 aria-hidden="true" /> Delete
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="mt-5">
                  <EmptyState
                    description="Create a service listing and it will appear in your storefront and the public marketplace."
                    title="Your storefront is ready"
                  />
                </Card>
              )}
            </section>
          </>
        ) : (
          <Card className="mt-8 p-6 sm:p-9">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">One account, more ways to participate</p>
              <h2 className="mt-3 text-2xl font-semibold">Turn on your provider tools.</h2>
              <p className="mt-3 text-sm leading-6 text-copy-muted">
                Create a storefront, publish service packages, and manage your own listings from this account. You can still use the same profile to explore the marketplace.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button disabled={enabling} onClick={enableProvider}>
                  {enabling ? "Setting up…" : "Enable provider profile"}
                </Button>
                <span className="text-xs text-copy-muted">This changes your provider capability on the server.</span>
              </div>
            </div>
          </Card>
        )}
      </div>
    </main>
  );
}
