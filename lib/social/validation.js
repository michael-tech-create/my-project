const POST_TYPES = new Set(["text", "project", "article"]);
const REPORT_REASONS = new Set(["spam", "harassment", "misinformation", "inappropriate", "other"]);

export function isDocumentId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 1500 && !value.includes("/");
}

export function validatePost(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Enter a post to publish." };
  }

  const type = POST_TYPES.has(input.type) ? input.type : "text";
  const text = typeof input.text === "string" ? input.text.trim() : "";
  if (text.length < 1 || text.length > 2000) {
    return { error: "Posts must contain between 1 and 2,000 characters." };
  }

  const projectTitle = typeof input.projectTitle === "string" ? input.projectTitle.trim() : "";
  if (type === "project" && (projectTitle.length < 2 || projectTitle.length > 100)) {
    return { error: "Project showcases need a title between 2 and 100 characters." };
  }

  let projectUrl = "";
  if (type === "project" && input.projectUrl) {
    try {
      const url = new URL(input.projectUrl);
      if (url.protocol !== "https:") return { error: "Project links must use HTTPS." };
      projectUrl = url.toString().slice(0, 2000);
    } catch {
      return { error: "Enter a valid HTTPS project link." };
    }
  }

  let media = null;
  if (Object.hasOwn(input, "media")) {
    if (!Array.isArray(input.media) || input.media.length > 4) {
      return { error: "Attach up to four images or videos to a post." };
    }
    const paths = new Set();
    media = [];
    for (const item of input.media) {
      if (!item || typeof item.objectPath !== "string" || !item.objectPath.startsWith("social/")) {
        return { error: "One of the media uploads is invalid. Upload it again." };
      }
      if (paths.has(item.objectPath)) return { error: "A media file can only be attached once." };
      paths.add(item.objectPath);
      media.push({
        objectPath: item.objectPath,
        alt: typeof item.alt === "string" ? item.alt.trim().slice(0, 140) : "",
      });
    }
  }

  return {
    value: {
      type,
      text,
      projectTitle: type === "project" ? projectTitle : "",
      projectUrl,
      media,
    },
  };
}

export function validateComment(input) {
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  if (text.length < 1 || text.length > 1000) {
    return { error: "Comments must contain between 1 and 1,000 characters." };
  }
  const parentCommentId = input?.parentCommentId || "";
  if (parentCommentId && !isDocumentId(parentCommentId)) {
    return { error: "The reply target is invalid." };
  }
  return { value: { text, parentCommentId } };
}

export function validateReportReason(reason) {
  return REPORT_REASONS.has(reason) ? reason : null;
}

export function getHashtags(text) {
  return [...new Set((text.match(/(?:^|\s)#([\p{L}\p{N}_]{1,40})/gu) || []).map((tag) => tag.trim().slice(1).toLowerCase()))].slice(0, 20);
}

export function getMentions(text) {
  return [...new Set((text.match(/@[a-z0-9][a-z0-9_]{2,23}/gi) || []).map((mention) => mention.slice(1).toLowerCase()))].slice(0, 20);
}

export function timestampToIso(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function safeAuthor(userId, profile = {}) {
  const name = typeof profile.name === "string" ? profile.name.trim().slice(0, 120) : "";
  return {
    id: userId,
    name: name || "Campus SkillHub member",
    username: typeof profile.username === "string" ? profile.username : "",
    image: typeof profile.image === "string" ? profile.image : "",
    headline: typeof profile.headline === "string" ? profile.headline : "",
  };
}
