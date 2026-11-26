"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { FiArrowLeft, FiArchive, FiCheck, FiCornerUpLeft, FiFileText, FiFlag, FiMessageCircle, FiPaperclip, FiPhone, FiPlus, FiSearch, FiSend, FiUsers, FiVideo, FiX } from "react-icons/fi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { TextField } from "@/components/ui/TextField";

const CallRoom = dynamic(() => import("@/components/communication/CallRoom"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[80] grid place-items-center bg-[#100f18] text-white">Connecting call controls…</div>,
});

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date);
}

function mergeMessages(existing, incoming) {
  const byId = new Map([...existing, ...incoming].map((message) => [message.id, message]));
  return [...byId.values()].sort((left, right) => new Date(left.createdAt || 0) - new Date(right.createdAt || 0));
}

function Avatar({ participant }) {
  if (participant?.image) return <Image alt="" className="size-10 shrink-0 rounded-full object-cover" height={40} src={participant.image} unoptimized width={40} />;
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand">{(participant?.name || "S").slice(0, 1).toUpperCase()}</span>;
}

function conversationTitle(conversation, currentUserId) {
  if (conversation.type === "group") return conversation.name || "Group conversation";
  return conversation.participants.find((participant) => participant.id !== currentUserId)?.name || "Conversation";
}

export default function MessagingCenter({ currentUserId, initialConversationId = "", initialCallId = "" }) {
  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(initialConversationId);
  const [messages, setMessages] = useState([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [replyTarget, setReplyTarget] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("spam");
  const [blockedUserId, setBlockedUserId] = useState("");
  const [archivedMode, setArchivedMode] = useState(false);
  const [typingIds, setTypingIds] = useState([]);
  const [messageCursor, setMessageCursor] = useState(null);
  const [messageHasMore, setMessageHasMore] = useState(false);
  const [conversationSearch, setConversationSearch] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newConversationOpen, setNewConversationOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [groupMode, setGroupMode] = useState(false);
  const [creatingConversation, setCreatingConversation] = useState(false);
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [callLoading, setCallLoading] = useState(false);
  const [typing, setTyping] = useState({});
  const typingTimeout = useRef(null);
  const remoteTypingTimeout = useRef(null);
  const fileInputRef = useRef(null);
  const selectedConversation = conversations.find((item) => item.id === selectedId) || null;

  const loadConversations = useCallback(async () => {
    setLoadingConversations(true);
    setError("");
    try {
      const payload = await readPayload(await fetch(`/api/conversations?limit=50&archived=${archivedMode}`, { cache: "no-store" }));
      setConversations(payload.conversations);
      if (!selectedId && payload.conversations.length) setSelectedId(payload.conversations[0].id);
    } catch (loadError) {
      setError(loadError.message || "Conversations could not be loaded.");
    } finally {
      setLoadingConversations(false);
    }
  }, [archivedMode, selectedId]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    const other = selectedConversation?.type === "direct"
      ? selectedConversation.participants.find((item) => item.id !== currentUserId)
      : null;
    if (!other) {
      setBlockedUserId("");
      return undefined;
    }
    let mounted = true;
    fetch(`/api/users/${encodeURIComponent(other.id)}/block`, { cache: "no-store" })
      .then(readPayload)
      .then((payload) => { if (mounted) setBlockedUserId(payload.blocked ? other.id : ""); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [currentUserId, selectedConversation]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return undefined;
    }
    let mounted = true;
    setLoadingMessages(true);
    setError("");
    async function loadInitialMessages() {
      try {
        const payload = await readPayload(await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/messages?limit=30`, { cache: "no-store" }));
        if (!mounted) return;
        setMessages(payload.messages);
        setMessageCursor(payload.nextCursor);
        setMessageHasMore(payload.hasMore);
        await fetch(`/api/conversations/${encodeURIComponent(selectedId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "read" }),
        });
      } catch (loadError) {
        if (mounted) setError(loadError.message || "Messages could not be loaded.");
      } finally {
        if (mounted) setLoadingMessages(false);
      }
    }
    loadInitialMessages();
    const source = new EventSource(`/api/conversations/${encodeURIComponent(selectedId)}/stream`);
    source.addEventListener("messages", (event) => {
      try {
        const incoming = JSON.parse(event.data);
        setMessages((current) => mergeMessages(current, incoming));
        if (incoming.some((message) => message.senderId !== currentUserId && !message.readBy.includes(currentUserId))) {
          fetch(`/api/conversations/${encodeURIComponent(selectedId)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "read" }),
          }).then(() => loadConversations());
        }
      } catch {
        setError("A live message update could not be read.");
      }
    });
    source.addEventListener("typing", (event) => {
      try {
        const incoming = JSON.parse(event.data);
        const cutoff = Date.now() - 8000;
        const active = incoming.filter((item) => item.updatedAt && new Date(item.updatedAt).getTime() > cutoff).map((item) => item.userId);
        setTypingIds(active);
        if (remoteTypingTimeout.current) clearTimeout(remoteTypingTimeout.current);
        if (active.length) remoteTypingTimeout.current = setTimeout(() => setTypingIds([]), 8000);
      } catch {
        setTypingIds([]);
      }
    });
    source.addEventListener("error", (event) => {
      if (event.data) setError("The live message stream is temporarily unavailable.");
    });
    return () => {
      mounted = false;
      source.close();
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      if (remoteTypingTimeout.current) clearTimeout(remoteTypingTimeout.current);
    };
  }, [currentUserId, loadConversations, selectedId]);

  useEffect(() => {
    const matching = conversations.find((item) => item.id === initialConversationId);
    if (matching) setSelectedId(matching.id);
  }, [conversations, initialConversationId]);

  useEffect(() => {
    if (!initialCallId) return;
    let mounted = true;
    fetch(`/api/calls/${encodeURIComponent(initialCallId)}`, { cache: "no-store" })
      .then(readPayload)
      .then((payload) => {
        if (!mounted) return;
        const call = payload.call;
        if (call.initiatorId !== currentUserId && call.status === "ringing") setIncomingCall(call);
        else if (call.status === "active" && call.acceptedBy.includes(currentUserId)) setActiveCall(call);
      })
      .catch((loadError) => { if (mounted) setError(loadError.message); });
    return () => { mounted = false; };
  }, [currentUserId, initialCallId]);

  const filteredConversations = useMemo(() => {
    const term = conversationSearch.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((item) => `${conversationTitle(item, currentUserId)} ${item.lastMessage?.text || ""}`.toLowerCase().includes(term));
  }, [conversationSearch, conversations, currentUserId]);

  async function loadOlderMessages() {
    if (!selectedId || !messageCursor) return;
    setLoadingOlder(true);
    try {
      const params = new URLSearchParams({ limit: "30", cursor: messageCursor });
      const payload = await readPayload(await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/messages?${params}`, { cache: "no-store" }));
      setMessages((current) => mergeMessages(payload.messages, current));
      setMessageCursor(payload.nextCursor);
      setMessageHasMore(payload.hasMore);
    } catch (loadError) {
      setError(loadError.message || "Earlier messages could not be loaded.");
    } finally {
      setLoadingOlder(false);
    }
  }

  async function sendTyping(isTyping) {
    if (!selectedId) return;
    try {
      await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/typing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typing: isTyping }),
      });
    } catch (typingError) {
      console.error("Typing status could not be updated.", typingError);
    }
  }

  function changeMessageDraft(value) {
    setMessageDraft(value);
    if (value.trim()) {
      if (!typing[selectedId]) {
        setTyping((current) => ({ ...current, [selectedId]: true }));
        sendTyping(true);
      }
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      typingTimeout.current = setTimeout(() => {
        setTyping((current) => ({ ...current, [selectedId]: false }));
        sendTyping(false);
      }, 4500);
    } else if (typing[selectedId]) {
      setTyping((current) => ({ ...current, [selectedId]: false }));
      sendTyping(false);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!selectedId || (!messageDraft.trim() && !attachment)) return;
    setError("");
    try {
      const payload = await readPayload(await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: messageDraft, attachment: attachment ? { objectPath: attachment.objectPath } : null, replyToMessageId: replyTarget?.id || "" }),
      }));
      setMessages((current) => mergeMessages(current, [payload.message]));
      setMessageDraft("");
      setAttachment(null);
      setReplyTarget(null);
      setTyping((current) => ({ ...current, [selectedId]: false }));
      await sendTyping(false);
      await loadConversations();
    } catch (sendError) {
      setError(sendError.message || "The message could not be sent.");
    }
  }

  async function uploadAttachment(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedId) return;
    setUploadingAttachment(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      const payload = await readPayload(await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/uploads`, { method: "POST", body: form }));
      setAttachment(payload.attachment);
    } catch (uploadError) {
      setError(uploadError.message || "The attachment could not be uploaded.");
    } finally {
      setUploadingAttachment(false);
    }
  }

  async function discardAttachment() {
    if (!attachment || !selectedId) { setAttachment(null); return; }
    try {
      await fetch(`/api/conversations/${encodeURIComponent(selectedId)}/uploads`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectPath: attachment.objectPath }),
      });
    } finally {
      setAttachment(null);
    }
  }

  async function archiveConversation(conversation) {
    try {
      await readPayload(await fetch(`/api/conversations/${encodeURIComponent(conversation.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: archivedMode ? "unarchive" : "archive" }),
      }));
      setConversations((current) => current.filter((item) => item.id !== conversation.id));
      if (selectedId === conversation.id) setSelectedId("");
    } catch (archiveError) {
      setError(archiveError.message || "The conversation could not be archived.");
    }
  }

  async function searchUsers(event) {
    event.preventDefault();
    if (userSearch.trim().length < 2) return;
    try {
      const params = new URLSearchParams({ q: userSearch.trim(), limit: "15" });
      const payload = await readPayload(await fetch(`/api/talent?${params}`, { cache: "no-store" }));
      setUserResults(payload.candidates.filter((candidate) => candidate.id !== currentUserId));
    } catch (searchError) {
      setError(searchError.message || "Student profiles could not be searched.");
    }
  }

  function toggleUser(candidate) {
    setSelectedUsers((current) => current.some((item) => item.id === candidate.id)
      ? current.filter((item) => item.id !== candidate.id)
      : [...current, candidate]);
  }

  async function createConversation(event) {
    event.preventDefault();
    const type = groupMode ? "group" : "direct";
    if (groupMode && selectedUsers.length < 2) {
      setError("Choose at least two other people for a group conversation.");
      return;
    }
    if (!groupMode && selectedUsers.length !== 1) {
      setError("Choose one person to start a direct conversation.");
      return;
    }
    setCreatingConversation(true);
    setError("");
    try {
      const payload = await readPayload(await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name: groupName,
          participantIds: selectedUsers.map((item) => item.id),
        }),
      }));
      setConversations((current) => [payload.conversation, ...current.filter((item) => item.id !== payload.conversation.id)]);
      setSelectedId(payload.conversation.id);
      setNewConversationOpen(false);
      setSelectedUsers([]);
      setGroupName("");
      setUserSearch("");
      setUserResults([]);
    } catch (createError) {
      setError(createError.message || "The conversation could not be started.");
    } finally {
      setCreatingConversation(false);
    }
  }

  async function startCall(callKind) {
    if (!selectedConversation) return;
    setCallLoading(true);
    setError("");
    try {
      const payload = await readPayload(await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selectedConversation.id, kind: callKind }),
      }));
      setActiveCall(payload.call);
    } catch (callError) {
      setError(callError.message || "The call could not be started.");
    } finally {
      setCallLoading(false);
    }
  }

  async function reportConversation(event) {
    event.preventDefault();
    if (!selectedConversation) return;
    try {
      await readPayload(await fetch(`/api/conversations/${encodeURIComponent(selectedConversation.id)}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason }),
      }));
      setReportOpen(false);
      setNotice("Thanks. Your report was sent for review.");
    } catch (reportError) {
      setError(reportError.message || "The conversation could not be reported.");
    }
  }

  async function toggleBlock(userId, name) {
    const blocked = blockedUserId === userId;
    if (!blocked && !window.confirm(`Block ${name}? They will not be able to message or call you.`)) return;
    try {
      await readPayload(await fetch(`/api/users/${encodeURIComponent(userId)}/block`, { method: blocked ? "DELETE" : "POST" }));
      setBlockedUserId(blocked ? "" : userId);
      setNotice(blocked ? "Member unblocked." : "Member blocked. They can no longer message or call you.");
    } catch (blockError) {
      setError(blockError.message || "The block setting could not be changed.");
    }
  }

  async function respondToCall(action) {
    if (!incomingCall) return;
    try {
      const payload = await readPayload(await fetch(`/api/calls/${encodeURIComponent(incomingCall.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      }));
      setIncomingCall(null);
      if (action === "accept") setActiveCall(payload.call);
      else setNotice("Call declined.");
    } catch (callError) {
      setError(callError.message || "The call response could not be sent.");
    }
  }

  const typingNames = typingIds.map((id) => selectedConversation?.participants.find((participant) => participant.id === id)?.name).filter(Boolean);

  return (
    <main className="min-h-[75vh] bg-page px-3 py-6 text-copy sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-5 flex items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Private space</p><h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Messages</h1><p className="mt-1 text-sm text-copy-muted">Direct and group conversations with live message updates.</p></div><Button href="/notifications" size="small" variant="secondary">Notifications</Button></header>
        {error ? <div className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">{error}</div> : null}
        {notice ? <div className="mb-4 rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand" role="status">{notice}</div> : null}
        {incomingCall ? (
          <Card className="mb-4 flex flex-col justify-between gap-3 border-brand/30 bg-brand-soft/40 p-4 sm:flex-row sm:items-center">
            <div><p className="font-semibold">Incoming {incomingCall.kind} call</p><p className="mt-1 text-sm text-copy-muted">{incomingCall.participantProfiles[incomingCall.initiatorId]?.name || "A member"} is calling from this conversation.</p></div>
            <div className="flex gap-2"><Button onClick={() => respondToCall("accept")} size="small">Accept</Button><Button onClick={() => respondToCall("reject")} size="small" variant="secondary">Decline</Button></div>
          </Card>
        ) : null}

        <Card className="grid min-h-[70vh] overflow-hidden lg:grid-cols-[19rem_minmax(0,1fr)]">
          <aside className={`${selectedId ? "hidden lg:flex" : "flex"} min-w-0 flex-col border-b border-line bg-surface lg:border-b-0 lg:border-r`}>
            <div className="border-b border-line p-4">
              <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{archivedMode ? "Archived" : "Conversations"}</h2><div className="flex items-center gap-1"><button aria-label={archivedMode ? "Show active conversations" : "Show archived conversations"} className="grid size-9 place-items-center rounded-xl text-copy-muted hover:bg-surface-muted" onClick={() => { setSelectedId(""); setArchivedMode((current) => !current); }} type="button"><FiArchive aria-hidden="true" /></button>{!archivedMode ? <button aria-label="Start a conversation" className="grid size-9 place-items-center rounded-xl bg-brand text-white" onClick={() => setNewConversationOpen((current) => !current)} type="button"><FiPlus aria-hidden="true" /></button> : null}</div></div>
              <label className="relative mt-3 block"><span className="sr-only">Search conversations</span><FiSearch aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-copy-muted" /><input className="min-h-10 w-full rounded-xl border border-line bg-page pl-9 pr-3 text-sm outline-none focus:border-brand" onChange={(event) => setConversationSearch(event.target.value)} placeholder="Search conversations" value={conversationSearch} /></label>
            </div>
            {newConversationOpen ? (
              <form className="space-y-3 border-b border-line bg-page p-4" onSubmit={createConversation}>
                <div className="flex items-center justify-between"><p className="text-sm font-semibold">New conversation</p><label className="flex items-center gap-2 text-xs"><input checked={groupMode} onChange={(event) => setGroupMode(event.target.checked)} type="checkbox" /> Group</label></div>
                {groupMode ? <TextField aria-label="Group name" maxLength={80} onChange={(event) => setGroupName(event.target.value)} placeholder="Group name" value={groupName} /> : null}
                <div className="flex gap-2"><TextField aria-label="Search students" onChange={(event) => setUserSearch(event.target.value)} placeholder="Search public profiles" value={userSearch} /><Button onClick={searchUsers} size="small" type="button">Search</Button></div>
                {selectedUsers.length ? <div className="flex flex-wrap gap-1">{selectedUsers.map((item) => <span className="rounded-full bg-brand-soft px-2 py-1 text-xs text-brand" key={item.id}>{item.name}</span>)}</div> : null}
                <div className="max-h-32 space-y-1 overflow-y-auto">{userResults.map((candidate) => (
                  <button className={`flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm hover:bg-surface ${selectedUsers.some((item) => item.id === candidate.id) ? "bg-brand-soft" : ""}`} key={candidate.id} onClick={() => toggleUser(candidate)} type="button"><span className="min-w-0 flex-1 truncate">{candidate.name}</span><span className="text-xs text-copy-muted">{selectedUsers.some((item) => item.id === candidate.id) ? <FiCheck aria-hidden="true" /> : `@${candidate.username}`}</span></button>
                ))}</div>
                <Button className="w-full" disabled={creatingConversation} size="small" type="submit">{creatingConversation ? "Starting…" : groupMode ? "Create group" : "Start chat"}</Button>
              </form>
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loadingConversations ? <p className="p-5 text-sm text-copy-muted">Loading conversations…</p> : filteredConversations.length ? filteredConversations.map((conversation) => {
                const participant = conversation.participants.find((item) => item.id !== currentUserId);
                return (
                  <button className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition hover:bg-surface-muted ${selectedId === conversation.id ? "bg-brand-soft/50" : ""}`} key={conversation.id} onClick={() => setSelectedId(conversation.id)} type="button">
                    {conversation.type === "group" ? <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand"><FiUsers aria-hidden="true" /></span> : <Avatar participant={participant} />}
                    <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{conversationTitle(conversation, currentUserId)}</span>{conversation.unreadCount ? <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{conversation.unreadCount}</span> : null}</span><span className="mt-1 block truncate text-xs text-copy-muted">{conversation.lastMessage?.text || conversation.lastMessage?.attachmentName || "Start the conversation"}</span></span>
                  </button>
                );
              }) : <p className="p-5 text-sm text-copy-muted">No conversations yet. Start one with a public student profile.</p>}
            </div>
          </aside>

          <section className={`${selectedId ? "flex" : "hidden lg:flex"} min-w-0 flex-col bg-page`} aria-label="Message thread">
            {selectedConversation ? (
              <>
                <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
                  <button aria-label="Back to conversations" className="grid size-9 place-items-center rounded-full text-copy-muted hover:bg-surface-muted lg:hidden" onClick={() => setSelectedId("")} type="button"><FiArrowLeft aria-hidden="true" /></button>
                  <div className="min-w-0 flex-1"><h2 className="truncate font-semibold">{conversationTitle(selectedConversation, currentUserId)}</h2><p className="truncate text-xs text-copy-muted">{selectedConversation.participants.map((item) => item.name).join(", ")}</p></div>
                  <Button aria-label="Start a voice call" disabled={callLoading} onClick={() => startCall("audio")} size="small" variant="secondary"><FiPhone aria-hidden="true" /></Button>
                  <Button aria-label="Start a video call" disabled={callLoading} onClick={() => startCall("video")} size="small" variant="secondary"><FiVideo aria-hidden="true" /></Button>
                  <Button aria-label={archivedMode ? "Restore conversation" : "Archive conversation"} onClick={() => archiveConversation(selectedConversation)} size="small" variant="quiet"><FiArchive aria-hidden="true" /></Button>
                  <Button aria-label="Report conversation" onClick={() => setReportOpen((current) => !current)} size="small" variant="quiet"><FiFlag aria-hidden="true" /></Button>
                  {selectedConversation.type === "direct" ? <Button onClick={() => { const other = selectedConversation.participants.find((item) => item.id !== currentUserId); if (other) toggleBlock(other.id, other.name); }} size="small" variant="quiet">{blockedUserId === selectedConversation.participants.find((item) => item.id !== currentUserId)?.id ? "Unblock" : "Block"}</Button> : null}
                </header>
                {reportOpen ? <form className="flex flex-wrap items-center gap-2 border-b border-line bg-surface p-3" onSubmit={reportConversation}><label className="sr-only" htmlFor="conversation-report-reason">Report reason</label><select className="min-h-9 flex-1 rounded-lg border border-line bg-page px-2 text-sm" id="conversation-report-reason" onChange={(event) => setReportReason(event.target.value)} value={reportReason}><option value="spam">Spam</option><option value="harassment">Harassment</option><option value="inappropriate">Inappropriate content</option><option value="impersonation">Impersonation</option><option value="other">Other</option></select><Button size="small" type="submit">Send report</Button><Button onClick={() => setReportOpen(false)} size="small" type="button" variant="quiet">Cancel</Button></form> : null}
                <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4 py-4 sm:px-6">
                  {loadingMessages && !messages.length ? <p className="m-auto text-sm text-copy-muted">Loading messages…</p> : null}
                  {!loadingMessages && !messages.length ? <div className="m-auto"><EmptyState description="Messages are private to the conversation participants." icon={<FiMessageCircle aria-hidden="true" />} title="Say hello" /></div> : null}
                  <div className="mt-auto space-y-3">
                    {messageHasMore ? <div className="text-center"><Button disabled={loadingOlder} onClick={loadOlderMessages} size="small" variant="secondary">{loadingOlder ? "Loading…" : "Load earlier messages"}</Button></div> : null}
                    {messages.map((message) => {
                      const own = message.senderId === currentUserId;
                      const participantsExceptSender = selectedConversation.participantIds.filter((id) => id !== message.senderId);
                      const seen = own && participantsExceptSender.length > 0 && participantsExceptSender.every((id) => message.readBy.includes(id));
                      return <div className={`flex ${own ? "justify-end" : "justify-start"}`} key={message.id}>
                        <div className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[72%] ${own ? "rounded-br-md bg-brand text-white" : "rounded-bl-md border border-line bg-surface"}`}>
                          {!own ? <p className="mb-1 text-xs font-semibold text-brand">{message.sender.name}</p> : null}
                          {message.replyTo ? <div className={`mb-2 rounded-lg border-l-2 px-2 py-1 text-xs ${own ? "border-white/60 bg-white/10" : "border-brand bg-page"}`}><span className="font-semibold">{message.replyTo.sender.name}</span><p className="mt-0.5 truncate">{message.replyTo.text || message.replyTo.attachmentName || "Attachment"}</p></div> : null}
                          {message.text ? <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p> : null}
                          {message.attachment ? <a className="mt-2 flex items-center gap-2 rounded-lg bg-black/5 p-2 text-sm underline-offset-2 hover:underline dark:bg-white/10" href={message.attachment.url} rel="noreferrer" target="_blank">{message.attachment.type === "image" ? <Image alt={message.attachment.name} className="max-h-64 max-w-full rounded-lg object-contain" height={320} src={message.attachment.url} unoptimized width={420} /> : <><FiFileText aria-hidden="true" /><span className="truncate">{message.attachment.name}</span></>}</a> : null}
                          {!own ? <button className="mt-2 inline-flex items-center gap-1 text-xs text-copy-muted hover:text-brand" onClick={() => setReplyTarget(message)} type="button"><FiCornerUpLeft aria-hidden="true" /> Reply</button> : null}
                          <p className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${own ? "text-white/70" : "text-copy-muted"}`}>{formatTime(message.createdAt)}{seen ? <FiCheck aria-label="Read" /> : null}</p>
                        </div>
                      </div>;
                    })}
                  </div>
                </div>
                <div className="min-h-6 px-5 text-xs text-copy-muted" aria-live="polite">{typingNames.length ? `${typingNames.join(", ")} ${typingNames.length > 1 ? "are" : "is"} typing…` : ""}</div>
                {(replyTarget || attachment) ? <div className="flex items-center gap-2 border-t border-line bg-surface px-4 py-2 text-xs text-copy-muted">{replyTarget ? <span className="min-w-0 flex-1 truncate">Replying to {replyTarget.sender.name}: {replyTarget.text || replyTarget.attachment?.name || "Attachment"}</span> : <span className="min-w-0 flex-1 truncate">{uploadingAttachment ? "Uploading attachment…" : `Attached: ${attachment?.name}`}</span>}<button aria-label="Cancel reply or remove attachment" className="grid size-8 place-items-center rounded-full hover:bg-surface-muted" onClick={() => { if (replyTarget) setReplyTarget(null); else discardAttachment(); }} type="button"><FiX aria-hidden="true" /></button></div> : null}
                <form className="flex items-end gap-2 border-t border-line bg-surface p-3 sm:p-4" onSubmit={sendMessage}>
                  <input accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" className="sr-only" onChange={uploadAttachment} ref={fileInputRef} type="file" />
                  <Button aria-label="Attach image or PDF" disabled={uploadingAttachment} onClick={() => fileInputRef.current?.click()} size="small" type="button" variant="secondary"><FiPaperclip aria-hidden="true" /></Button>
                  <label className="sr-only" htmlFor="message-draft">Message</label>
                  <textarea className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-line bg-page px-4 py-3 text-sm leading-5 outline-none focus:border-brand focus:ring-4 focus:ring-brand/10" id="message-draft" maxLength={4000} onChange={(event) => changeMessageDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Write a message…" value={messageDraft} />
                  <Button aria-label="Send message" disabled={uploadingAttachment || (!messageDraft.trim() && !attachment)} type="submit"><FiSend aria-hidden="true" /></Button>
                </form>
              </>
            ) : <div className="m-auto px-5"><EmptyState description="Select a conversation or start a new one with a public student profile." icon={<FiMessageCircle aria-hidden="true" />} title="Your messages" /></div>}
          </section>
        </Card>
      </div>
      {activeCall ? <CallRoom callId={activeCall.id} kind={activeCall.kind} onClose={() => setActiveCall(null)} /> : null}
    </main>
  );
}
