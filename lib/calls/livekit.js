import { AccessToken, LiveKitAPI } from "livekit-server-sdk";
import { AuthorizationError } from "@/lib/auth/authorization";

export function getLiveKitSetupStatus() {
  const missing = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]
    .filter((name) => !process.env[name]);
  return { ready: missing.length === 0, missing };
}

export async function createLiveKitToken(actor, roomName) {
  const setup = getLiveKitSetupStatus();
  if (!setup.ready) {
    throw new AuthorizationError(503, "LIVEKIT_UNAVAILABLE", `Calling is not configured. Set ${setup.missing.join(", ")} in .env.local.`);
  }
  const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
    identity: actor.id,
    name: actor.profile.name || "Campus SkillHub member",
    ttl: "2h",
  });
  token.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true, canPublishData: true });
  return token.toJwt();
}

export async function deleteLiveKitRoom(roomName) {
  if (!getLiveKitSetupStatus().ready || !roomName) return;
  try {
    const client = new LiveKitAPI();
    await client.room.deleteRoom(roomName);
  } catch (error) {
    console.error("LiveKit room cleanup failed.", error);
  }
}
