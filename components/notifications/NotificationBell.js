"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiBell, FiCheck, FiExternalLink, FiX } from "react-icons/fi";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Notifications could not be updated.");
  return payload;
}

export default function NotificationBell({ enabled }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") return undefined;
    const source = new EventSource("/api/notifications/stream");
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        setNotifications(payload.notifications || []);
        setUnreadCount(payload.unreadCount || 0);
        setError("");
      } catch {
        setError("Live notification updates could not be read.");
      }
    };
    source.onerror = () => setError("Reconnecting to notifications…");
    return () => source.close();
  }, [enabled]);

  async function markRead(notificationId) {
    try {
      await readPayload(await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      }));
      setNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, read: true } : item));
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (readError) {
      setError(readError.message);
    }
  }

  async function markAllRead() {
    try {
      await readPayload(await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      }));
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (readError) {
      setError(readError.message);
    }
  }

  if (!enabled) return null;

  return (
    <div className="relative">
      <button aria-expanded={open} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} className="relative grid size-10 place-items-center rounded-full text-copy-muted transition hover:bg-surface-muted hover:text-copy" onClick={() => setOpen((current) => !current)} type="button">
        <FiBell aria-hidden="true" />
        {unreadCount ? <span className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-12 z-[60] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface text-copy shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3"><h2 className="font-semibold">Notifications</h2><button aria-label="Close notifications" className="grid size-8 place-items-center rounded-full text-copy-muted hover:bg-surface-muted" onClick={() => setOpen(false)} type="button"><FiX aria-hidden="true" /></button></div>
          {error ? <p className="px-4 py-2 text-xs text-amber-700 dark:text-amber-300">{error}</p> : null}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length ? notifications.slice(0, 8).map((notification) => (
              <Link className={`block border-b border-line px-4 py-3 transition hover:bg-surface-muted ${notification.read ? "" : "bg-brand-soft/40"}`} href={notification.href} key={notification.id} onClick={async (event) => { event.preventDefault(); setOpen(false); if (!notification.read) await markRead(notification.id); router.push(notification.href); }}>
                <span className="flex items-start gap-2"><span className="min-w-0 flex-1 text-sm leading-5">{notification.message}</span>{notification.read ? null : <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />}</span>
              </Link>
            )) : <p className="px-4 py-8 text-center text-sm text-copy-muted">You’re all caught up.</p>}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-line p-3">
            <button className="inline-flex items-center gap-1 text-xs font-semibold text-copy-muted hover:text-brand" disabled={!unreadCount} onClick={markAllRead} type="button"><FiCheck aria-hidden="true" /> Mark all read</button>
            <Link className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline" href="/notifications" onClick={() => setOpen(false)}>All notifications <FiExternalLink aria-hidden="true" /></Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
