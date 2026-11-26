import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";

const footerLinks = [
  { href: "/#marketplace", label: "Marketplace" },
  { href: "/dashboard/services", label: "Services" },
  { href: "/dashboard/about", label: "About Campus SkillHub" },
  { href: "/auth/login", label: "Create a profile" },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-surface text-copy">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr] md:py-16 lg:px-8">
        <div className="max-w-md">
          <Link aria-label="Campus SkillHub home" className="inline-flex items-center gap-2.5" href="/">
            <span className="grid size-9 place-items-center rounded-xl bg-brand text-sm font-black text-white dark:text-[#100f18]">
              CS
            </span>
            <span className="text-lg font-bold tracking-tight">Campus SkillHub</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-copy-muted">
            A campus-powered place to discover student services, share your work, and grow your next opportunity.
          </p>
        </div>

        <nav aria-label="Footer navigation">
          <h2 className="text-sm font-semibold">Explore</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {footerLinks.map((link) => (
              <li key={link.href}>
                <Link
                  className="inline-flex items-center gap-1 text-sm text-copy-muted transition hover:text-brand"
                  href={link.href}
                >
                  {link.label}
                  <FiArrowUpRight aria-hidden="true" className="opacity-60" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-5 text-copy-muted">
            Terms and privacy pages are being prepared.
          </p>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-copy-muted sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <span>© {new Date().getFullYear()} Campus SkillHub</span>
          <span>Built for student talent and campus communities.</span>
        </div>
      </div>
    </footer>
  );
}
