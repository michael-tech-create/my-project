"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  FiBookmark,
  FiBriefcase,
  FiCheck,
  FiChevronDown,
  FiCornerDownRight,
  FiExternalLink,
  FiFlag,
  FiHeart,
  FiMessageCircle,
  FiMoreHorizontal,
  FiRepeat,
  FiSend,
  FiShare2,
  FiTrash2,
  FiTrendingUp,
  FiUserPlus,
  FiX,
} from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

const feedTabs = [
  { id: "recent", label: "For you" },
  { id: "following", label: "Following" },
  { id: "saved", label: "Saved" },
];

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

function Avatar({ author, size = "size-10" }) {
  if (author?.image) {
    return (
      <Image
        alt=""
        className={`${size} shrink-0 rounded-full object-cover`}
        height={44}
        src={author.image}
        unoptimized
        width={44}
      />
    );
  }
  return (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand`}>
      {(author?.name || "S").slice(0, 1).toUpperCase()}
    </span>
  );
}

function formatDate(value) {
  if (!value) return "Just now";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function MediaGallery({ media = [] }) {
  if (!media.length) return null;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {media.map((item, index) => item.type === "video" ? (
        <video className="max-h-[520px] w-full rounded-2xl border border-line bg-black object-contain sm:col-span-2" controls key={`${item.url}-${index}`} preload="metadata" playsInline>
          <source src={item.url} type={item.mimeType || undefined} />
          Your browser cannot play this video.
        </video>
      ) : (
        <Image
          alt={item.alt || "Image shared with this post"}
          className="max-h-[520px] w-full rounded-2xl border border-line object-cover"
          height={700}
          key={`${item.url}-${index}`}
          src={item.url}
          unoptimized
          width={1000}
        />
      ))}
    </div>
  );
}

function AuthorLink({ author }) {
  const href = author?.username ? `/u/${encodeURIComponent(author.username)}` : null;
  return (
    <div className="min-w-0">
      {href ? (
        <Link className="truncate font-semibold text-copy hover:text-brand" href={href}>
          {author.name}
        </Link>
      ) : (
        <p className="truncate font-semibold">{author?.name || "Campus SkillHub member"}</p>
      )}
      <p className="truncate text-xs text-copy-muted">
        {author?.username ? `@${author.username}` : author?.headline || "Campus SkillHub member"}
      </p>
    </div>
  );
}

function RichText({ text, className = "" }) {
  const parts = String(text || "").split(/(@[a-z0-9][a-z0-9_]{2,23}|#[\p{L}\p{N}_]{1,40})/giu);
  return (
    <p className={`whitespace-pre-wrap break-words text-sm leading-7 text-copy sm:text-[15px] ${className}`}>
      {parts.map((part, index) => {
        if (part.startsWith("@")) {
          return <Link className="font-semibold text-brand hover:underline" href={`/u/${encodeURIComponent(part.slice(1).toLowerCase())}`} key={`${index}-${part}`}>{part}</Link>;
        }
        if (part.startsWith("#")) {
          return <Link className="font-semibold text-brand hover:underline" href={`/feed?q=${encodeURIComponent(part)}`} key={`${index}-${part}`}>{part}</Link>;
        }
        return part;
      })}
    </p>
  );
}

function CommentRow({ comment, onReply }) {
  return (
    <div className={`flex gap-3 ${comment.parentCommentId ? "ml-8 border-l border-line pl-4" : ""}`}>
      <Avatar author={comment.author} size="size-8" />
      <div className="min-w-0 flex-1 rounded-2xl bg-page px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-sm font-semibold">{comment.author.name}</span>
          <time className="text-[11px] text-copy-muted">{formatDate(comment.createdAt)}</time>
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{comment.text}</p>
        {!comment.parentCommentId ? (
          <button className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-copy-muted hover:text-brand" onClick={() => onReply(comment)} type="button">
            <FiCornerDownRight aria-hidden="true" /> Reply
          </button>
        ) : null}
      </div>
    </div>
  );
}

function PostCard({
  currentUserId,
  onBookmark,
  onDelete,
  onEdit,
  onFollow,
  onLike,
  onRepost,
  post,
  setNotice,
  updateCommentCount,
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);
  const [commentCursor, setCommentCursor] = useState(null);
  const [commentHasMore, setCommentHasMore] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("inappropriate");
  const [busyAction, setBusyAction] = useState("");
  const mine = currentUserId && post.author.id === currentUserId;

  async function loadComments(cursor = "") {
    setCommentLoading(true);
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (cursor) params.set("cursor", cursor);
      const payload = await readPayload(await fetch(`/api/posts/${encodeURIComponent(post.id)}/comments?${params}`));
      setComments((current) => cursor ? [...current, ...payload.comments] : payload.comments);
      setCommentCursor(payload.nextCursor);
      setCommentHasMore(payload.hasMore);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCommentLoading(false);
    }
  }

  async function toggleComments() {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (nextOpen && comments.length === 0) await loadComments();
  }

  async function submitComment(event) {
    event.preventDefault();
    if (!commentDraft.trim()) return;
    setCommentSaving(true);
    try {
      const payload = await readPayload(await fetch(`/api/posts/${encodeURIComponent(post.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: commentDraft, parentCommentId: replyTarget?.id || "" }),
      }));
      setComments((current) => [payload.comment, ...current]);
      setCommentDraft("");
      setReplyTarget(null);
      updateCommentCount(post.id, 1);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setCommentSaving(false);
    }
  }

  async function sharePost() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/feed?post=${encodeURIComponent(post.id)}`);
      setNotice("Post link copied.");
    } catch {
      setNotice("Your browser could not copy the post link.");
    }
  }

  async function submitReport() {
    setBusyAction("report");
    try {
      await readPayload(await fetch(`/api/posts/${encodeURIComponent(post.id)}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason }),
      }));
      setNotice("Thanks. The post was sent for review.");
      setReportOpen(false);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusyAction("");
    }
  }

  async function runAction(name, callback) {
    setBusyAction(name);
    try {
      await callback(post);
    } catch (error) {
      setNotice(error.message || "The action could not be completed.");
    } finally {
      setBusyAction("");
    }
  }

  const bodyPost = post.type === "repost" && post.originalPost ? post.originalPost : post;
  const bodyAuthor = post.type === "repost" && post.originalPost
    ? (post.originalPost.authorSnapshot || { name: "Campus SkillHub member", username: "" })
    : post.author;

  return (
    <motion.article
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.24 }}
    >
      <Card className="p-5 sm:p-6">
        {post.type === "repost" ? (
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold text-copy-muted">
            <FiRepeat aria-hidden="true" className="text-brand" /> {post.author.name} reposted
          </p>
        ) : null}
        <div className="flex items-start gap-3">
          <Avatar author={post.author} size="size-11" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <AuthorLink author={post.author} />
            <time className="ml-auto shrink-0 text-[11px] text-copy-muted">{formatDate(post.createdAt)}</time>
          </div>
          <details className="group relative">
            <summary aria-label="More post actions" className="grid size-9 cursor-pointer list-none place-items-center rounded-full text-copy-muted hover:bg-surface-muted">
              <FiMoreHorizontal aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-10 z-10 w-40 rounded-xl border border-line bg-surface p-1 shadow-lg">
              {mine ? (
                <>
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-muted" onClick={() => onEdit(post)} type="button">Edit post</button>
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30" onClick={() => onDelete(post)} type="button"><FiTrash2 aria-hidden="true" /> Delete</button>
                </>
              ) : (
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-muted" onClick={() => setReportOpen((open) => !open)} type="button"><FiFlag aria-hidden="true" /> Report post</button>
              )}
            </div>
          </details>
        </div>

        {post.type === "project" && bodyPost.projectTitle ? (
          <div className="mt-5 rounded-2xl border border-brand/15 bg-brand-soft/50 p-4">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand"><FiBriefcase aria-hidden="true" /> Project showcase</p>
            <h3 className="mt-2 text-lg font-semibold">{bodyPost.projectTitle}</h3>
            {bodyPost.projectUrl ? (
              <a className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" href={bodyPost.projectUrl} rel="noreferrer" target="_blank">
                View project <FiExternalLink aria-hidden="true" />
              </a>
            ) : null}
          </div>
        ) : null}
        {post.type === "article" ? <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand">Professional article</p> : null}
        <RichText className="mt-4" text={bodyPost.text} />
        {post.type !== "repost" ? <MediaGallery media={post.media} /> : null}
        {bodyPost.hashtags?.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {bodyPost.hashtags.map((tag) => (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand" key={tag}>#{tag}</span>
            ))}
          </div>
        ) : null}
        {post.type === "repost" ? (
          <div className="mt-4 rounded-2xl border border-line bg-page p-4">
            <div className="flex items-center gap-3">
              <Avatar author={bodyAuthor} size="size-8" />
              <AuthorLink author={bodyAuthor} />
            </div>
            <RichText className="mt-3" text={bodyPost.text} />
            {bodyPost.projectTitle ? <p className="mt-2 font-semibold">{bodyPost.projectTitle}</p> : null}
            <MediaGallery media={bodyPost.media || []} />
          </div>
        ) : null}

        {reportOpen ? (
          <div className="mt-4 rounded-2xl border border-line bg-page p-4">
            <label className="text-xs font-semibold" htmlFor={`report-${post.id}`}>Why are you reporting this post?</label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <select className="min-h-10 flex-1 rounded-xl border border-line bg-surface px-3 text-sm" id={`report-${post.id}`} onChange={(event) => setReportReason(event.target.value)} value={reportReason}>
                <option value="inappropriate">Inappropriate content</option>
                <option value="spam">Spam</option>
                <option value="harassment">Harassment</option>
                <option value="misinformation">Misinformation</option>
                <option value="other">Other</option>
              </select>
              <Button disabled={busyAction === "report"} onClick={submitReport} size="small">{busyAction === "report" ? "Sending…" : "Send report"}</Button>
              <Button onClick={() => setReportOpen(false)} size="small" variant="secondary"><FiX aria-hidden="true" /></Button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3">
          <button aria-label={post.liked ? "Unlike post" : "Like post"} aria-pressed={post.liked} className={`inline-flex min-h-9 items-center gap-2 text-sm font-medium transition ${post.liked ? "text-rose-600" : "text-copy-muted hover:text-rose-600"}`} disabled={!currentUserId || busyAction === "like"} onClick={() => runAction("like", onLike)} type="button">
            <FiHeart aria-hidden="true" className={post.liked ? "fill-current" : ""} /> {post.likeCount}
          </button>
          <button aria-expanded={commentsOpen} className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-copy-muted hover:text-brand" onClick={toggleComments} type="button">
            <FiMessageCircle aria-hidden="true" /> {post.commentCount}
          </button>
          <button className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-copy-muted hover:text-brand" disabled={!currentUserId || busyAction === "repost" || mine} onClick={() => runAction("repost", onRepost)} type="button">
            <FiRepeat aria-hidden="true" /> {post.repostCount}
          </button>
          <button aria-label={post.bookmarked ? "Remove saved post" : "Save post"} aria-pressed={post.bookmarked} className={`ml-auto inline-flex min-h-9 items-center gap-2 text-sm font-medium ${post.bookmarked ? "text-brand" : "text-copy-muted hover:text-brand"}`} disabled={!currentUserId || busyAction === "bookmark"} onClick={() => runAction("bookmark", onBookmark)} type="button">
            <FiBookmark aria-hidden="true" className={post.bookmarked ? "fill-current" : ""} />
          </button>
          <button aria-label="Copy post link" className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-copy-muted hover:text-brand" onClick={sharePost} type="button"><FiShare2 aria-hidden="true" /></button>
          {currentUserId && !mine ? (
            <button aria-pressed={post.following} className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-copy-muted hover:text-brand" disabled={busyAction === "follow"} onClick={() => runAction("follow", onFollow)} type="button">
              {post.following ? <FiCheck aria-hidden="true" /> : <FiUserPlus aria-hidden="true" />}
              <span className="sr-only">{post.following ? "Following author" : "Follow author"}</span>
            </button>
          ) : null}
        </div>

        {!currentUserId ? <p className="mt-2 text-xs text-copy-muted"><Link className="font-semibold text-brand hover:underline" href="/auth/login?callbackUrl=%2Ffeed">Sign in</Link> to like, comment, follow, or save posts.</p> : null}

        {commentsOpen ? (
          <div className="mt-4 space-y-4 border-t border-line pt-4">
            {currentUserId ? (
              <form className="flex items-start gap-3" onSubmit={submitComment}>
                <Avatar author={{ name: "You" }} size="size-8" />
                <div className="min-w-0 flex-1">
                  {replyTarget ? <p className="mb-1 flex items-center gap-1 text-xs text-copy-muted"><FiCornerDownRight aria-hidden="true" /> Replying to {replyTarget.author.name}<button className="ml-auto text-brand" onClick={() => setReplyTarget(null)} type="button">Cancel</button></p> : null}
                  <div className="flex items-center gap-2">
                    <TextField aria-label="Write a comment" maxLength={1000} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add a thoughtful comment…" value={commentDraft} />
                    <Button aria-label="Send comment" disabled={commentSaving || !commentDraft.trim()} size="small" type="submit"><FiSend aria-hidden="true" /></Button>
                  </div>
                </div>
              </form>
            ) : null}
            {commentLoading && comments.length === 0 ? <p className="text-sm text-copy-muted">Loading comments…</p> : null}
            {comments.map((comment) => <CommentRow comment={comment} key={comment.id} onReply={setReplyTarget} />)}
            {commentHasMore ? <button className="text-sm font-semibold text-brand hover:underline" disabled={commentLoading} onClick={() => loadComments(commentCursor)} type="button">{commentLoading ? "Loading…" : "Load earlier comments"}</button> : null}
            {!commentLoading && comments.length === 0 ? <p className="text-sm text-copy-muted">No comments yet. Start the conversation.</p> : null}
          </div>
        ) : null}
      </Card>
    </motion.article>
  );
}

export default function SocialFeed({ currentUserId, initialAuthorId = "", initialQuery = "" }) {
  const [activeTab, setActiveTab] = useState("recent");
  const [posts, setPosts] = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState({ type: "text", text: "", projectTitle: "", projectUrl: "" });
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeSearch, setActiveSearch] = useState(initialQuery);
  const [savingPost, setSavingPost] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingMediaCount, setEditingMediaCount] = useState(0);
  const [mediaUploads, setMediaUploads] = useState([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const fetchPath = useMemo(() => {
    if (activeTab === "saved") return "/api/bookmarks";
    const params = new URLSearchParams({ limit: "20" });
    if (activeTab === "following") params.set("following", "1");
    else params.set("trending", "1");
    if (activeTab === "recent" && initialAuthorId) params.set("authorId", initialAuthorId);
    if (activeSearch) params.set("q", activeSearch);
    return `/api/posts?${params}`;
  }, [activeSearch, activeTab, initialAuthorId]);

  const loadFeed = useCallback(async ({ append = false, nextCursor = "" } = {}) => {
    setError("");
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const url = new URL(fetchPath, window.location.origin);
      if (nextCursor) url.searchParams.set("cursor", nextCursor);
      const payload = await readPayload(await fetch(url, { cache: "no-store" }));
      setPosts((current) => append ? [...current, ...payload.posts] : payload.posts);
      setCursor(payload.nextCursor);
      setHasMore(payload.hasMore);
      if (payload.trending) setTrending(payload.trending);
    } catch (loadError) {
      setError(loadError.message || "The feed could not be loaded.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [fetchPath]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  function updatePost(postId, patch) {
    setPosts((current) => current.map((post) => post.id === postId ? { ...post, ...patch } : post));
  }

  async function mutatePost(post, endpoint, method = "POST") {
    const payload = await readPayload(await fetch(endpoint, { method, headers: { "Content-Type": "application/json" } }));
    return payload;
  }

  const actions = {
    async like(post) {
      const payload = await mutatePost(post, `/api/posts/${encodeURIComponent(post.id)}/likes`);
      updatePost(post.id, payload);
    },
    async bookmark(post) {
      const payload = await mutatePost(post, `/api/posts/${encodeURIComponent(post.id)}/bookmarks`);
      if (activeTab === "saved" && !payload.bookmarked) {
        setPosts((current) => current.filter((item) => item.id !== post.id));
      } else {
        updatePost(post.id, payload);
      }
    },
    async follow(post) {
      const endpoint = `/api/users/${encodeURIComponent(post.author.id)}/follow`;
      const payload = await mutatePost(post, endpoint, post.following ? "DELETE" : "POST");
      setPosts((current) => current.map((item) => item.author.id === post.author.id ? { ...item, following: payload.following } : item));
    },
    async repost(post) {
      const payload = await mutatePost(post, `/api/posts/${encodeURIComponent(post.id)}/reposts`);
      updatePost(post.id, { repostCount: post.repostCount + (payload.changed ? 1 : 0) });
      if (payload.changed) setNotice("Reposted to your profile.");
      else setNotice("You have already reposted this post.");
    },
  };

  async function submitPost(event) {
    event.preventDefault();
    setSavingPost(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(editingId ? `/api/posts/${encodeURIComponent(editingId)}` : "/api/posts", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          ...(!editingId || mediaUploads.length ? { media: mediaUploads.map(({ objectPath, alt }) => ({ objectPath, alt })) } : {}),
        }),
      });
      const payload = await readPayload(response);
      if (editingId) {
        setPosts((current) => current.map((post) => post.id === editingId ? payload.post : post));
        setNotice("Your post was updated.");
      } else {
        setPosts((current) => [payload.post, ...current]);
        setNotice("Your post is live.");
      }
      setEditingId(null);
      setEditingMediaCount(0);
      setMediaUploads([]);
      setDraft({ type: "text", text: "", projectTitle: "", projectUrl: "" });
    } catch (saveError) {
      setError(saveError.message || "Your post could not be published.");
    } finally {
      setSavingPost(false);
    }
  }

  function startEdit(post) {
    setEditingId(post.id);
    setEditingMediaCount(post.media?.length || 0);
    setMediaUploads([]);
    setDraft({ type: post.type, text: post.text, projectTitle: post.projectTitle || "", projectUrl: post.projectUrl || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadSelectedFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    setMediaError("");
    if (files.length + mediaUploads.length > 4) {
      setMediaError("Attach up to four images or videos to a post.");
      return;
    }
    setMediaUploading(true);
    try {
      for (const file of files) {
        const form = new FormData();
        form.set("file", file);
        form.set("alt", file.name.replace(/\.[^.]+$/, "").slice(0, 140));
        const payload = await readPayload(await fetch("/api/social/uploads", { method: "POST", body: form }));
        setMediaUploads((current) => [...current, payload.media]);
      }
    } catch (uploadError) {
      setMediaError(uploadError.message || "The upload could not be completed.");
    } finally {
      setMediaUploading(false);
    }
  }

  async function removeMediaUpload(item) {
    try {
      await readPayload(await fetch("/api/social/uploads", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectPath: item.objectPath }),
      }));
      setMediaUploads((current) => current.filter((media) => media.objectPath !== item.objectPath));
    } catch (removeError) {
      setMediaError(removeError.message || "The upload could not be removed.");
    }
  }

  async function deletePost(post) {
    if (!window.confirm("Delete this post? This will remove it from public feeds.")) return;
    try {
      await mutatePost(post, `/api/posts/${encodeURIComponent(post.id)}`, "DELETE");
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setNotice("Post removed.");
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  function updateCommentCount(postId, amount) {
    setPosts((current) => current.map((post) => post.id === postId ? { ...post, commentCount: post.commentCount + amount } : post));
  }

  function searchFeed(event) {
    event.preventDefault();
    setActiveSearch(searchInput.trim());
    setActiveTab("recent");
  }

  const tabDescription = activeTab === "following"
    ? "Updates from students and creators you follow."
    : activeTab === "saved"
      ? "A private collection of posts you saved for later."
      : "Student work, ideas, and professional milestones from across campus.";

  return (
    <main className="min-h-[75vh] bg-page px-4 py-10 text-copy sm:px-6 md:py-14 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">Campus community</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Student feed</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-muted">Share the work you are proud of, discover campus talent, and keep up with your community.</p>
          </div>
          {currentUserId ? <Button href="/dashboard/profile" variant="secondary">Complete your profile <FiChevronDown aria-hidden="true" className="-rotate-90" /></Button> : null}
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section className="min-w-0 space-y-5" aria-label="Student posts">
            {currentUserId ? (
              <Card className="p-5 sm:p-6">
                <form className="space-y-4" onSubmit={submitPost}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{editingId ? "Edit your post" : "Share an update"}</p>
                      <p className="mt-1 text-xs text-copy-muted">Share a project, idea, or milestone with your campus community.</p>
                    </div>
                    {editingId ? <button aria-label="Cancel edit" className="grid size-9 place-items-center rounded-full text-copy-muted hover:bg-surface-muted" onClick={() => { setEditingId(null); setEditingMediaCount(0); setMediaUploads([]); setDraft({ type: "text", text: "", projectTitle: "", projectUrl: "" }); }} type="button"><FiX aria-hidden="true" /></button> : null}
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label className="sr-only" htmlFor="post-type">Post format</label>
                    <select className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm" id="post-type" onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))} value={draft.type}>
                      <option value="text">Update</option>
                      <option value="project">Project showcase</option>
                      <option value="article">Professional article</option>
                    </select>
                    <span className="text-xs text-copy-muted">Use #hashtags to help people discover your post.</span>
                  </div>
                  {draft.type === "project" ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField aria-label="Project title" maxLength={100} onChange={(event) => setDraft((current) => ({ ...current, projectTitle: event.target.value }))} placeholder="Project title" required value={draft.projectTitle} />
                      <TextField aria-label="Project link" onChange={(event) => setDraft((current) => ({ ...current, projectUrl: event.target.value }))} placeholder="Project link (HTTPS, optional)" type="url" value={draft.projectUrl} />
                    </div>
                  ) : null}
                  <label className="sr-only" htmlFor="post-text">Post content</label>
                  <textarea className="min-h-32 w-full resize-y rounded-2xl border border-line bg-page px-4 py-3 text-sm leading-6 outline-none placeholder:text-copy-muted focus:border-brand focus:ring-4 focus:ring-brand/10" id="post-text" maxLength={2000} minLength={1} onChange={(event) => setDraft((current) => ({ ...current, text: event.target.value }))} placeholder="What are you learning, building, or celebrating?" required value={draft.text} />
                  {editingId && editingMediaCount ? <p className="text-xs text-copy-muted">Your {editingMediaCount} existing attachment{editingMediaCount === 1 ? " is" : "s are"} kept. Adding new media replaces them.</p> : null}
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-copy transition hover:border-brand/40 hover:bg-brand-soft">
                      <FiBriefcase aria-hidden="true" />
                      {mediaUploading ? "Uploading…" : "Add images or video"}
                      <input accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" className="sr-only" disabled={mediaUploading || mediaUploads.length >= 4} multiple onChange={uploadSelectedFiles} type="file" />
                    </label>
                    <span className="text-xs text-copy-muted">Up to 4 files · images 8 MB · videos 20 MB</span>
                  </div>
                  {mediaError ? <p className="text-sm text-red-700 dark:text-red-300" role="alert">{mediaError}</p> : null}
                  {mediaUploads.length ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {mediaUploads.map((media) => (
                        <div className="relative overflow-hidden rounded-2xl border border-line bg-page" key={media.objectPath}>
                          {media.type === "video" ? <video className="h-40 w-full bg-black object-contain" controls preload="metadata"><source src={media.url} type={media.mimeType} /></video> : <Image alt={media.alt || "Upload preview"} className="h-40 w-full object-cover" height={240} src={media.url} unoptimized width={400} />}
                          <button aria-label={`Remove ${media.alt || "upload"}`} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-surface text-copy shadow" onClick={() => removeMediaUpload(media)} type="button"><FiX aria-hidden="true" /></button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <span aria-live="polite" className="text-xs text-copy-muted">{draft.text.length}/2,000 characters</span>
                    <Button disabled={savingPost || mediaUploading || !draft.text.trim()} type="submit"><FiSend aria-hidden="true" />{savingPost ? "Publishing…" : editingId ? "Save changes" : "Publish post"}</Button>
                  </div>
                </form>
              </Card>
            ) : (
              <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                <div><p className="font-semibold">Your campus voice belongs here.</p><p className="mt-1 text-sm text-copy-muted">Sign in to publish work, follow students, and join conversations.</p></div>
                <Button href="/auth/login?callbackUrl=%2Ffeed">Join the community</Button>
              </Card>
            )}

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex w-fit items-center gap-1 rounded-2xl border border-line bg-surface p-1">
                {feedTabs.map((tab) => (
                  <button aria-pressed={activeTab === tab.id} className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${activeTab === tab.id ? "bg-brand text-white shadow-sm dark:text-[#100f18]" : "text-copy-muted hover:text-copy"}`} disabled={tab.id !== "recent" && !currentUserId} key={tab.id} onClick={() => { setActiveTab(tab.id); setActiveSearch(""); setSearchInput(""); }} type="button">{tab.label}</button>
                ))}
              </div>
              <form className="flex gap-2" onSubmit={searchFeed}>
                <TextField aria-label="Search posts" onChange={(event) => setSearchInput(event.target.value)} placeholder="Search posts or #topics" value={searchInput} />
                <Button aria-label="Search feed" size="small" type="submit">Search</Button>
              </form>
            </div>

            <p className="text-sm text-copy-muted">{tabDescription}{activeSearch ? ` Search: “${activeSearch}”.` : ""}</p>
            {notice ? <div className="flex items-start justify-between gap-3 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">{notice}<button aria-label="Dismiss message" className="shrink-0" onClick={() => setNotice("")} type="button"><FiX aria-hidden="true" /></button></div> : null}
            {error ? <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}

            {loading ? (
              <div className="space-y-4" aria-label="Loading feed" role="status">
                {[0, 1, 2].map((item) => <div className="h-52 animate-pulse rounded-2xl border border-line bg-surface" key={item} />)}
              </div>
            ) : posts.length ? (
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard
                    currentUserId={currentUserId}
                    key={post.id}
                    onBookmark={actions.bookmark}
                    onDelete={deletePost}
                    onEdit={startEdit}
                    onFollow={actions.follow}
                    onLike={actions.like}
                    onRepost={actions.repost}
                    post={post}
                    setNotice={setNotice}
                    updateCommentCount={updateCommentCount}
                  />
                ))}
                {hasMore ? <div className="pt-2 text-center"><Button disabled={loadingMore} onClick={() => loadFeed({ append: true, nextCursor: cursor })} variant="secondary">{loadingMore ? "Loading more…" : "Load more posts"}</Button></div> : null}
              </div>
            ) : (
              <Card><EmptyState
                description={activeTab === "saved" ? "Save posts from your feed and they will be collected here." : activeTab === "following" ? "Follow students from their posts to build a feed around the people you care about." : activeSearch ? "Try another keyword or hashtag. Search checks the latest 100 posts." : "Be the first to share a project, an idea, or a milestone with your campus community."}
                icon={<FiMessageCircle aria-hidden="true" />}
                title={activeTab === "saved" ? "No saved posts yet" : activeTab === "following" ? "Your following feed is quiet" : "The feed is ready for its first post"}
              /></Card>
            )}
          </section>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <Card className="p-5">
              <div className="flex items-center gap-2"><FiTrendingUp aria-hidden="true" className="text-brand" /><h2 className="font-semibold">Trending topics</h2></div>
              <p className="mt-1 text-xs leading-5 text-copy-muted">Popular hashtags in the latest 200 posts.</p>
              {trending.length ? (
                <ul className="mt-4 space-y-2">
                  {trending.map((topic, index) => (
                    <li key={topic.tag}>
                      <button className="group flex w-full items-center justify-between rounded-xl p-2 text-left hover:bg-surface-muted" onClick={() => { setSearchInput(`#${topic.tag}`); setActiveSearch(topic.tag); setActiveTab("recent"); }} type="button">
                        <span><span className="mr-2 text-xs text-copy-muted">0{index + 1}</span><span className="font-semibold text-brand">#{topic.tag}</span></span>
                        <span className="text-xs text-copy-muted">{topic.count}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 text-sm text-copy-muted">Topics will appear as students post.</p>}
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Build your presence</h2>
              <p className="mt-2 text-sm leading-6 text-copy-muted">A complete profile helps classmates and recruiters understand what you do.</p>
              <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline" href={currentUserId ? "/dashboard/profile" : "/auth/login?callbackUrl=%2Fdashboard%2Fprofile"}>Update your profile <FiExternalLink aria-hidden="true" /></Link>
            </Card>
            <p className="px-1 text-xs leading-5 text-copy-muted">Posts and interactions are stored in your Campus SkillHub account. Public posts show your chosen username, profile image, headline, and post content.</p>
          </aside>
        </div>
      </div>
    </main>
  );
}
