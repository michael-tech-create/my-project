"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { FiArrowUpRight, FiMenu, FiMoon, FiSun, FiX } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import NotificationBell from "@/components/notifications/NotificationBell";

const navLinks = [
  { href: "/#marketplace", label: "Marketplace" },
  { href: "/feed", label: "Student feed" },
  { href: "/messages", label: "Messages" },
  { href: "/opportunities", label: "Opportunities" },
  { href: "/talent", label: "Student talent" },
  { href: "/dashboard/services", label: "Services" },
  { href: "/dashboard/about", label: "About" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(null);
  const { data: session } = useSession();
  const isSignedIn = Boolean(session?.user);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("campus-skillhub-theme");
    const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    setTheme(savedTheme === "dark" || savedTheme === "light" ? savedTheme : systemTheme);
  }, []);

  useEffect(() => {
    if (!theme) return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem("campus-skillhub-theme", theme);
  }, [theme]);

  function closeMenu() {
    setMenuOpen(false);
  }

  function toggleTheme() {
    setTheme((currentTheme) => (currentTheme === "dark" ? "light" : "dark"));
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-surface/95 text-copy backdrop-blur-xl">
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <Link
          aria-label="Campus SkillHub home"
          className="flex shrink-0 items-center gap-2.5"
          href="/"
          onClick={closeMenu}
        >
          <span className="grid size-9 place-items-center rounded-xl bg-brand text-sm font-black tracking-tight text-white dark:text-[#100f18]">
            CS
          </span>
          <span className="text-base font-bold tracking-tight sm:text-lg">Campus SkillHub</span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-4 lg:flex xl:gap-6">
          {navLinks.map((link) => (
            <Link
              className="text-sm font-medium text-copy-muted transition hover:text-brand"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <NotificationBell enabled={isSignedIn} />
          <button
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="grid size-10 place-items-center rounded-full text-copy-muted transition hover:bg-surface-muted hover:text-copy"
            onClick={toggleTheme}
            type="button"
          >
            {theme === "dark" ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>
          {isSignedIn ? (
            <Link
              className="ml-1 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold text-copy transition hover:border-brand/40 hover:bg-brand-soft"
              href="/dashboard/profile"
            >
              <span className="grid size-6 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                {(session.user.name || session.user.email || "S").slice(0, 1).toUpperCase()}
              </span>
              Profile
            </Link>
          ) : (
            <Link
              className="px-3 py-2 text-sm font-semibold text-copy-muted transition hover:text-brand"
              href="/auth/login"
            >
              Log in
            </Link>
          )}
          <Button className="ml-1" href={isSignedIn ? "/dashboard" : "/auth/login"}>
            {isSignedIn ? "Go to dashboard" : "Create your profile"}
            <FiArrowUpRight aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <button
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="grid size-10 place-items-center rounded-full text-copy-muted hover:bg-surface-muted"
            onClick={toggleTheme}
            type="button"
          >
            {theme === "dark" ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
          </button>
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="grid size-10 place-items-center rounded-full text-copy hover:bg-surface-muted"
            onClick={() => setMenuOpen((isOpen) => !isOpen)}
            type="button"
          >
            {menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav aria-label="Mobile navigation" className="border-t border-line bg-surface px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                className="rounded-xl px-3 py-3 text-sm font-medium text-copy-muted hover:bg-surface-muted hover:text-copy"
                href={link.href}
                key={link.href}
                onClick={closeMenu}
              >
                {link.label}
              </Link>
            ))}
            {isSignedIn ? (
              <>
                <Link className="rounded-xl px-3 py-3 text-sm font-medium text-copy-muted hover:bg-surface-muted hover:text-copy" href="/dashboard/profile" onClick={closeMenu}>Your profile</Link>
                <Link className="rounded-xl px-3 py-3 text-sm font-medium text-copy-muted hover:bg-surface-muted hover:text-copy" href="/notifications" onClick={closeMenu}>Notifications</Link>
              </>
            ) : (
              <Link
                className="rounded-xl px-3 py-3 text-sm font-medium text-copy-muted hover:bg-surface-muted hover:text-copy"
                href="/auth/login"
                onClick={closeMenu}
              >
                Log in
              </Link>
            )}
            <Button
              className="mt-2 w-full"
              href={isSignedIn ? "/dashboard" : "/auth/login"}
              onClick={closeMenu}
            >
              {isSignedIn ? "Go to dashboard" : "Create your profile"}
              <FiArrowUpRight aria-hidden="true" />
            </Button>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
