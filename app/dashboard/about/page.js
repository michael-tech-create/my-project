import Image from "next/image";
import { FiArrowUpRight, FiCompass, FiLayers, FiUsers } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const principles = [
  {
    icon: FiCompass,
    title: "Start close to home",
    description: "Find useful skills and services within the campus community around you.",
  },
  {
    icon: FiLayers,
    title: "Let the work speak",
    description: "Give student talent a place to be discovered and professional experience to grow.",
  },
  {
    icon: FiUsers,
    title: "One student, many paths",
    description: "A shared account can support learning, service work, community, and career goals.",
  },
];

export default function AboutPage() {
  return (
    <main className="bg-page text-copy">
      <section className="relative isolate overflow-hidden bg-[#17142e] text-white">
        <div aria-hidden="true" className="absolute -right-40 -top-48 size-[34rem] rounded-full bg-[#765fe7]/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1fr_0.8fr] md:items-center md:py-28 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-200">About Campus SkillHub</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">
              Student talent deserves a place in the spotlight.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-indigo-100/80 sm:text-lg">
              Campus SkillHub is building a campus-powered marketplace and professional network where students can find services, share their work, and meet new opportunities.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/#marketplace">
                Explore services
                <FiArrowUpRight aria-hidden="true" />
              </Button>
              <Button
                className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                href="/auth/login"
                variant="secondary"
              >
                Join the community
              </Button>
            </div>
          </div>
          <div className="relative mx-auto h-[330px] w-full max-w-[440px] overflow-hidden rounded-[2rem] border border-white/15 shadow-2xl sm:h-[400px]">
            <Image
              alt="Students working together on a campus project"
              className="object-cover"
              fill
              priority
              sizes="(max-width: 768px) 90vw, 420px"
              src="/student.jpg"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#17142e]/80 via-transparent to-transparent" />
            <p className="absolute bottom-6 left-6 right-6 text-xl font-semibold text-white">The next opportunity can start with the people around you.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">What we believe</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">More than a list of services.</h2>
          <p className="mt-4 text-base leading-7 text-copy-muted">
            We want the marketplace, student portfolios, professional connections, and career opportunities to feel like parts of one campus ecosystem.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {principles.map(({ description, icon: Icon, title }) => (
            <Card className="p-6 sm:p-7" key={title}>
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-xl text-brand">
                <Icon aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-copy-muted">{description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-20 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-soft px-6 py-8 sm:px-9 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Find your place in the campus talent community.</h2>
            <p className="mt-2 text-sm leading-6 text-copy-muted">Explore the current catalogue or sign in to continue.</p>
          </div>
          <Button href="/auth/login">
            Get started
            <FiArrowUpRight aria-hidden="true" />
          </Button>
        </div>
      </section>
    </main>
  );
}
