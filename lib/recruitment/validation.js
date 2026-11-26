const JOB_TYPES = new Set(["job", "internship", "freelance"]);
const JOB_STATUSES = new Set(["open", "paused", "closed"]);
const APPLICATION_STATUSES = new Set([
  "submitted",
  "under_review",
  "shortlisted",
  "interview_scheduled",
  "accepted",
  "rejected",
  "withdrawn",
]);

function text(value, maximum) {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function httpsUrl(value, label) {
  if (!value) return { value: "" };
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return { error: `${label} must use HTTPS.` };
    return { value: url.toString().slice(0, 2000) };
  } catch {
    return { error: `Enter a valid HTTPS ${label.toLowerCase()}.` };
  }
}

export function validateCompany(input) {
  const name = text(input?.name, 100);
  const description = text(input?.description, 2000);
  const campus = text(input?.campus, 120);
  if (name.length < 2) return { error: "Company or organisation name must contain at least 2 characters." };
  if (description.length < 20) return { error: "Add a company description of at least 20 characters." };
  const website = httpsUrl(text(input?.website, 2000), "Website");
  const logoUrl = httpsUrl(text(input?.logoUrl, 2000), "Logo URL");
  if (website.error || logoUrl.error) return { error: website.error || logoUrl.error };
  return { value: { name, description, campus, website: website.value, logoUrl: logoUrl.value } };
}

export function validateJob(input) {
  const title = text(input?.title, 120);
  const description = text(input?.description, 6000);
  const type = JOB_TYPES.has(input?.type) ? input.type : "";
  const campus = text(input?.campus, 120);
  const location = text(input?.location, 160);
  const compensation = text(input?.compensation, 120);
  const skills = Array.isArray(input?.skills)
    ? [...new Set(input.skills.map((item) => text(item, 40).toLowerCase()).filter(Boolean))].slice(0, 20)
    : [];
  if (title.length < 5) return { error: "Opportunity title must contain at least 5 characters." };
  if (description.length < 30) return { error: "Add an opportunity description of at least 30 characters." };
  if (!type) return { error: "Choose a job, internship, or freelance opportunity." };
  if (skills.some((skill) => skill.length < 2)) return { error: "Each required skill must contain at least 2 characters." };
  return {
    value: {
      title,
      description,
      type,
      campus,
      location,
      compensation,
      skills,
    },
  };
}

export function validateApplication(input) {
  const proposal = text(input?.proposal, 2000);
  if (proposal.length < 30) return { error: "Tell the recruiter why you are a good fit (at least 30 characters)." };
  return { value: { proposal } };
}

export function validateInterview(input) {
  const scheduledAt = typeof input?.scheduledAt === "string" ? new Date(input.scheduledAt) : null;
  const meetingType = ["video", "voice", "onsite"].includes(input?.meetingType) ? input.meetingType : "";
  const location = text(input?.location, 200);
  const note = text(input?.note, 1000);
  const earliest = Date.now() + 60 * 1000;
  const latest = Date.now() + 180 * 24 * 60 * 60 * 1000;
  if (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < earliest || scheduledAt.getTime() > latest) {
    return { error: "Choose an interview time between 1 minute and 180 days from now." };
  }
  if (!meetingType) return { error: "Choose video, voice, or onsite as the interview format." };
  if (meetingType === "onsite" && location.length < 2) return { error: "Add the interview location for an onsite interview." };
  return { value: { scheduledAt, meetingType, location, note } };
}

export function isJobStatus(value) {
  return JOB_STATUSES.has(value);
}

export function isApplicationStatus(value) {
  return APPLICATION_STATUSES.has(value);
}
