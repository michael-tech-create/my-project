"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiArrowUpRight, FiSearch } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";

const categoryImages = {
  Tutoring: "/student.jpg",
  Tech: "/tech.jpg",
  Catering: "/catering.jpg",
  Fashion: "/fashion-designer.webp",
  Entertainment: "/dj.jpeg",
  "stylish haircut for men": "/barber.webp",
  Beauty: "/hairdressers.jpg",
};

function getImage(service) {
  const localImage = service.images?.find(
    (image) => typeof image === "string" && image.startsWith("/") && !image.startsWith("//")
  );
  if (localImage) return localImage;
  if (service.image?.startsWith("/")) return service.image;
  return categoryImages[service.cat] || "/campusskill.png";
}

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadServices() {
      try {
        const response = await fetch("/api/services", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "The service catalogue could not be loaded.");
        if (!Array.isArray(payload)) throw new Error("The service catalogue returned an unexpected response.");
        setServices(payload);
      } catch (loadError) {
        if (loadError.name === "AbortError") return;
        console.error("Failed to load the services gallery.", loadError);
        setError(loadError.message || "The service catalogue could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadServices();
    return () => controller.abort();
  }, []);

  const isSampleCatalogue = services.length > 0 && services.every((service) => service.sample);

  return (
    <main className="bg-page text-copy">
      <section className="bg-surface-muted/70">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Campus marketplace</p>
          <div className="mt-3 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Services and skills around you.</h1>
              <p className="mt-4 text-base leading-7 text-copy-muted">
                Explore the current catalogue of student service categories and published offers.
              </p>
            </div>
            <Link className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:text-brand-strong" href="/#marketplace">
              Search the catalogue <FiArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-16 lg:px-8">
        {isSampleCatalogue ? (
          <div className="mb-7 rounded-2xl border border-amber-300/50 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100">
            <span className="font-semibold">Example catalogue.</span> These categories are sample content, not active provider offers.
          </div>
        ) : null}

        {error ? (
          <Card>
            <EmptyState description={error} title="Services are temporarily unavailable" />
          </Card>
        ) : loading ? (
          <div aria-label="Loading services" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status">
            {Array.from({ length: 6 }, (_, index) => (
              <Card className="p-3" key={index}>
                <Skeleton className="h-52" />
                <Skeleton className="mt-4 h-5 w-2/3" />
                <Skeleton className="mt-3 h-4 w-full" />
              </Card>
            ))}
            <span className="sr-only">Loading services</span>
          </div>
        ) : services.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <Card as="article" className="overflow-hidden p-3" key={service.id || service.title}>
                <div className="relative h-52 overflow-hidden rounded-xl bg-surface-muted">
                  <Image alt="" className="object-cover" fill sizes="(max-width: 640px) 100vw, 33vw" src={getImage(service)} />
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
                  <p className="text-xs font-bold uppercase tracking-wide text-brand">{service.cat}</p>
                  <h2 className="mt-2 text-xl font-semibold">{service.title}</h2>
                  <p className="mt-2 min-h-10 text-sm leading-5 text-copy-muted">
                    {service.description || "A service category in the Campus SkillHub marketplace."}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-xs text-copy-muted">{service.sample ? "Sample content" : service.campus || "Campus service"}</span>
                    <Button href="/#marketplace" size="small" variant="secondary">
                      Browse <FiArrowUpRight aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState description="Published service offers will appear here." title="No services published yet" />
          </Card>
        )}

        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-copy-muted">
          <FiSearch aria-hidden="true" />
          <span>Use the marketplace search to find a service by name or category.</span>
        </div>
      </section>
    </main>
  );
}
