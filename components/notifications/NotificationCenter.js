"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiBell, FiCheck, FiChevronDown } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

export default function NotificationCenter() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (nextCursor = "") => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "30" });
      if (nextCursor) params.set("cursor", nextCursor);
      const payload = await readPayload(await fetch(`/api/notifications?${params}`, { cache: "no-store" }));
      setNotifications((current) => nextCursor ? [...current, ...payload.notifications] : payload.notifications);
      setUnreadCount((current) => nextCursor ? current : payload.unreadCount);
      setCursor(payload.nextCursor);
      setHasMore(payload.hasMore);
    } catch (loadError) {
      setError(loadError.message || "Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function markOneRead(notification) {
    if (notification.read) return;
    try {
      await readPayload(await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: notification.id }),
      }));
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read: true } : item));
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (markError) {
      setError(markError.message || "The notification could not be marked as read.");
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
    } catch (markError) {
      setError(markError.message || "Notifications could not be marked as read.");
    }
  }

  return (
    <main className="min-h-[70vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Your updates</p><h1 className="mt-2 text-3xl font-semibold">Notifications</h1><p className="mt-2 text-sm text-copy-muted">Persistent activity related to your profile and opportunities.</p></div><Button disabled={!unreadCount} onClick={markAllRead} variant="secondary"><FiCheck aria-hidden="true" /> Mark all read</Button></header>
        {error ? <div className="mb-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}
        {loading && !notifications.length ? <div className="h-60 animate-pulse rounded-2xl border border-line bg-surface" role="status" /> : notifications.length ? (
          <div className="space-y-2">{notifications.map((notification) => (
            <Card className={`flex items-start gap-3 p-4 transition ${notification.read ? "" : "border-brand/30 bg-brand-soft/30"}`} key={notification.id}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-brand"><FiBell aria-hidden="true" /></span>
              <div className="min-w-0 flex-1"><Link className="text-sm font-medium leading-6 hover:text-brand" href={notification.href} onClick={async (event) => { event.preventDefault(); await markOneRead(notification); router.push(notification.href); }}>{notification.message}</Link><p className="mt-1 text-xs text-copy-muted">{notification.createdAt ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.createdAt)) : "Recently"}</p></div>
              {!notification.read ? <span aria-label="Unread" className="mt-2 size-2 shrink-0 rounded-full bg-brand" /> : null}
            </Card>
          ))}</div>
        ) : <Card><EmptyState description="Likes, comments, follows, messages, application updates, and interview invitations will appear here." icon={<FiBell aria-hidden="true" />} title="You’re all caught up" /></Card>}
        {hasMore ? <div className="mt-5 text-center"><Button disabled={loading} onClick={() => load(cursor)} variant="secondary">{loading ? "Loading…" : "Load earlier notifications"}<FiChevronDown aria-hidden="true" /></Button></div> : null}
        <p className="mt-5 text-center text-xs leading-5 text-copy-muted">Push notifications are not enabled until Firebase Cloud Messaging is configured.</p>
      </div>
    </main>
  );
}
