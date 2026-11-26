"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { FiArrowDown, FiArrowUpRight, FiSearch, FiZap } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { TextField } from "@/components/ui/TextField";

const categoryImages = {
  Tutoring: "/student.jpg",
  Tech: "/tech.jpg",
  Catering: "/catering.jpg",
  Fashion: "/fashion-designer.webp",
  Entertainment: "/dj.jpeg",
  "stylish haircut for men": "/barber.webp",
  Beauty: "/hairdressers.jpg",
};

function getServiceImage(service) {
  const localImage = service.images?.find(
    (image) => typeof image === "string" && image.startsWith("/") && !image.startsWith("//")
  );

  if (localImage) return localImage;
  if (service.image?.startsWith("/")) return service.image;
  return categoryImages[service.cat] || "/campusskill.png";
}

function formatNaira(amount) {
  return new Intl.NumberFormat("en-NG", {
    currency: "NGN",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(amount);
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const { data: session } = useSession();

  useEffect(() => {
    const controller = new AbortController();

    async function fetchServices() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/services", {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || "The service catalogue could not be loaded.");
        }

        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error("The service catalogue returned an unexpected response.");
        }

        setServices(data);
      } catch (fetchError) {
        if (fetchError.name === "AbortError") return;
        console.error("Failed to fetch the public service catalogue.", fetchError);
        setError(fetchError.message || "The service catalogue could not be loaded.");
        setServices([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    fetchServices();
    return () => controller.abort();
  }, [reloadKey]);

  const categories = useMemo(
    () => ["All", ...new Set(services.map((service) => service.cat).filter(Boolean))],
    [services]
  );

  const filteredServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return services.filter((service) => {
      const matchesCategory = category === "All" || service.cat === category;
      const searchableText = `${service.title || ""} ${service.cat || ""} ${service.description || ""}`;
      return matchesCategory && searchableText.toLowerCase().includes(query);
    });
  }, [category, search, services]);

  const hasSampleData = services.length > 0 && services.every((service) => service.sample);
  return (
    <main className="overflow-hidden bg-page text-copy">
      <section className="relative isolate overflow-hidden bg-[#17142e] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-48 -top-48 size-[34rem] rounded-full bg-[#6a5cf1]/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-64 right-0 size-[34rem] rounded-full bg-[#b06ff3]/20 blur-3xl"
        />
        <div className="relative mx-auto grid min-h-[620px] max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:min-h-[680px] md:grid-cols-[1.05fr_0.95fr] md:py-20 lg:px-8">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-indigo-100">
              <FiZap aria-hidden="true" className="text-violet-200" />
              A talent marketplace built around campus
            </div>
            <h1 className="mt-7 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-[-0.04em] sm:text-5xl md:text-6xl lg:text-[4.35rem]">
              Your next great find is already on campus.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-indigo-100/80 sm:text-lg sm:leading-8">
              Discover student services, explore creative work, and make local talent easier to find.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button className="min-h-12 px-5" href="#marketplace">
                Explore the marketplace
                <FiArrowDown aria-hidden="true" />
              </Button>
              <Button
                className="min-h-12 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                href={session?.user ? "/dashboard/profile" : "/auth/login"}
                variant="secondary"
              >
                {session?.user ? "View your profile" : "Join Campus SkillHub"}
                <FiArrowUpRight aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-indigo-100/75">
              <span>Student services</span>
              <span aria-hidden="true" className="text-white/30">•</span>
              <span>Campus creativity</span>
              <span aria-hidden="true" className="text-white/30">•</span>
              <span>Professional growth</span>
            </div>
          </div>

          <div aria-label="Student services and creative work" className="relative mx-auto h-[350px] w-full max-w-[540px] sm:h-[440px] md:h-[500px]">
            <div className="absolute left-[4%] top-[9%] h-[73%] w-[65%] -rotate-3 overflow-hidden rounded-[2rem] border border-white/20 bg-white/10 shadow-2xl">
              <Image
                alt="Students studying together on campus"
                className="object-cover"
                fill
                priority
                sizes="(max-width: 768px) 60vw, 380px"
                src="/student.jpg"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17142e]/90 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-100/70">Learn together</p>
                <p className="mt-1 text-xl font-semibold">Skills are closer than you think.</p>
              </div>
            </div>
            <div className="absolute right-[1%] top-[2%] h-[45%] w-[43%] rotate-3 overflow-hidden rounded-[1.75rem] border border-white/20 bg-white/10 shadow-xl">
              <Image
                alt="A student working on a digital project"
                className="object-cover"
                fill
                sizes="(max-width: 768px) 40vw, 250px"
                src="/tech.jpg"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#17142e]/80 to-transparent" />
              <span className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-[#17142e]/60 px-3 py-1 text-xs font-medium">Build something</span>
            </div>
            <div className="absolute bottom-[2%] right-[1%] w-[49%] rounded-2xl border border-white/15 bg-[#25213f]/90 p-4 shadow-xl backdrop-blur-md sm:p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">Campus SkillHub</p>
              <p className="mt-2 text-sm leading-6 text-indigo-50/80">A shared starting point for finding talent and showing what you can do.</p>
            </div>
            <div className="absolute bottom-[10%] left-[0%] grid size-16 place-items-center rounded-2xl border border-white/15 bg-[#7568ef] text-2xl font-black shadow-lg sm:size-[4.5rem]">
              CS
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20 lg:px-8" id="marketplace">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Explore the marketplace</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Find a skill for what you need.</h2>
            <p className="mt-3 text-sm leading-6 text-copy-muted sm:text-base">
              Browse the campus catalogue by skill or category. New provider listings will appear here as they are published.
            </p>
          </div>
          <div className="w-full lg:max-w-md">
            <div className="relative">
              <FiSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-lg text-copy-muted" />
              <TextField
                aria-label="Search services"
                autoComplete="off"
                className="pl-11 pr-12"
                id="marketplace-search"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Try tutoring, design, tech..."
                type="search"
                value={search}
              />
              {search ? (
                <button
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-copy-muted hover:bg-surface-muted hover:text-copy"
                  onClick={() => setSearch("")}
                  type="button"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {hasSampleData ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-300/50 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100">
            <span className="mt-0.5 size-2 shrink-0 rounded-full bg-amber-500" />
            <p>
              <span className="font-semibold">Example catalogue.</span> These sample categories are not provider offers. Real listings will replace them when published.
            </p>
          </div>
        ) : null}

        <div aria-label="Filter services by category" className="mt-7 flex gap-2 overflow-x-auto pb-2" role="group">
          {categories.map((item) => (
            <button
              aria-pressed={category === item}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                category === item
                  ? "border-brand bg-brand text-white dark:text-[#100f18]"
                  : "border-line bg-surface text-copy-muted hover:border-brand/40 hover:text-brand"
              }`}
              key={item}
              onClick={() => setCategory(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>

        {error ? (
          <Card className="mt-8">
            <EmptyState
              action={
                <Button onClick={() => setReloadKey((key) => key + 1)} variant="secondary">
                  Try again
                </Button>
              }
              description={error}
              title="The catalogue did not load"
            />
          </Card>
        ) : loading ? (
          <div aria-label="Loading service catalogue" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status">
            {Array.from({ length: 6 }, (_, index) => (
              <Card className="overflow-hidden p-3" key={index}>
                <Skeleton className="h-48" />
                <Skeleton className="mt-4 h-4 w-1/3" />
                <Skeleton className="mt-3 h-6 w-3/4" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-2/3" />
              </Card>
            ))}
            <span className="sr-only">Loading services</span>
          </div>
        ) : filteredServices.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredServices.map((service) => (
              <div className="h-full" key={service.id || `${service.title}-${service.cat}`}>
                <Card as="article" className="group h-full overflow-hidden p-3 transition-transform duration-200 hover:-translate-y-1">
                  <div className="relative h-48 overflow-hidden rounded-xl bg-surface-muted">
                    <Image
                      alt=""
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      src={getServiceImage(service)}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#17142e]/40 to-transparent" />
                    <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-[#17142e]/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                      {service.cat}
                    </span>
                    {service.sample ? (
                      <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#40335f]">
                        Example listing
                      </span>
                    ) : service.legacy ? (
                      <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#40335f]">
                        Legacy listing
                      </span>
                    ) : null}
                  </div>
                  <div className="px-2 pb-2 pt-4">
                    <h3 className="text-lg font-semibold leading-6 text-copy">{service.title}</h3>
                    <p className="mt-2 min-h-10 text-sm leading-5 text-copy-muted">
                      {service.description || "A student service listing from the campus marketplace."}
                    </p>
                    <div className="mt-4 flex min-h-8 items-center justify-between gap-3 border-t border-line pt-3 text-xs text-copy-muted">
                      <span>{service.campus || "Campus service"}</span>
                      {Number.isSafeInteger(service.priceNGN) ? (
                        <span className="text-sm font-bold text-copy">{formatNaira(service.priceNGN)}</span>
                      ) : service.sample ? (
                        <span>Example only</span>
                      ) : (
                        <span>Price set by provider</span>
                      )}
                    </div>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        ) : (
          <Card className="mt-8">
            <EmptyState
              action={
                search || category !== "All" ? (
                  <Button
                    onClick={() => {
                      setSearch("");
                      setCategory("All");
                    }}
                    variant="secondary"
                  >
                    Clear filters
                  </Button>
                ) : null
              }
              description={
                error
                  ? "Try again in a moment."
                  : "There are no published services in this view yet. Check back as the campus catalogue grows."
              }
              title={search || category !== "All" ? "No matching services" : "No services published yet"}
            />
          </Card>
        )}
      </section>

      <section className="border-y border-line bg-surface-muted/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_0.85fr] md:items-center md:py-20 lg:px-8">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">For students with skills to share</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Make your work easier to discover.</h2>
            <p className="mt-4 text-sm leading-7 text-copy-muted sm:text-base">
              Join with one account and start building your professional presence on Campus SkillHub.
            </p>
            <div className="mt-7">
              <Button href={session?.user ? "/dashboard/profile" : "/auth/login"}>
                {session?.user ? "Go to your profile" : "Continue with Google"}
                <FiArrowUpRight aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="relative mt-7 h-52 overflow-hidden rounded-3xl sm:h-64">
              <Image alt="A creative student project" className="object-cover" fill sizes="45vw" src="/fashion-designer.webp" />
            </div>
            <div className="relative h-52 overflow-hidden rounded-3xl sm:h-64">
              <Image alt="Students sharing skills and ideas" className="object-cover" fill sizes="45vw" src="/catering.jpg" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
