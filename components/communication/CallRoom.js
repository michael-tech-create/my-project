"use client";

import { useEffect, useRef, useState } from "react";
import { ConnectionQuality, Room, RoomEvent, Track } from "livekit-client";
import {
  FiMic,
  FiMicOff,
  FiMonitor,
  FiPhoneOff,
  FiVideo,
  FiVideoOff,
  FiX,
} from "react-icons/fi";
import { Button } from "@/components/ui/Button";

async function readPayload(response) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The call could not be connected.");
  return payload;
}

function TrackTile({ item }) {
  const hostRef = useRef(null);

  useEffect(() => {
    if (!hostRef.current) return undefined;
    let element;
    try {
      element = item.track.attach();
      element.autoplay = true;
      element.playsInline = true;
      if (item.track.kind === Track.Kind.Audio) {
        element.muted = item.local;
        element.className = "hidden";
      } else {
        element.muted = item.local;
        element.className = "h-full max-h-[60vh] w-full rounded-2xl bg-black object-contain";
      }
      hostRef.current.appendChild(element);
    } catch (error) {
      console.error("A LiveKit track could not be attached.", error);
    }
    return () => {
      if (!element) return;
      item.track.detach(element);
      element.remove();
    };
  }, [item.local, item.track]);

  return <div className={item.track.kind === Track.Kind.Audio ? "hidden" : "min-h-48 rounded-2xl bg-[#100f18] p-2"} ref={hostRef} />;
}

function collectTracks(room) {
  const participants = [room.localParticipant, ...room.remoteParticipants.values()];
  return participants.flatMap((participant) => [...participant.trackPublications.values()]
    .filter((publication) => publication.track)
    .map((publication) => ({
      id: `${participant.identity}:${publication.trackSid || publication.track.sid || publication.track.source}`,
      track: publication.track,
      participant,
      local: participant.isLocal,
    })));
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const remainder = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export default function CallRoom({ callId, kind, onClose }) {
  const [room, setRoom] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [screenShareEnabled, setScreenShareEnabled] = useState(false);
  const [quality, setQuality] = useState("unknown");
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [deviceWarning, setDeviceWarning] = useState("");
  const roomRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    let activeRoom;
    let ticker;

    async function connect() {
      try {
        const tokenResponse = await fetch(`/api/calls/${encodeURIComponent(callId)}/token`, { method: "POST" });
        const credentials = await readPayload(tokenResponse);
        if (!mounted) return;
        activeRoom = new Room({ adaptiveStream: true, dynacast: true });
        roomRef.current = activeRoom;
        setRoom(activeRoom);
        const refresh = () => {
          if (!mounted) return;
          setTracks(collectTracks(activeRoom));
          setQuality(activeRoom.localParticipant.connectionQuality || ConnectionQuality.Unknown);
        };
        [
          RoomEvent.TrackSubscribed,
          RoomEvent.TrackUnsubscribed,
          RoomEvent.LocalTrackPublished,
          RoomEvent.LocalTrackUnpublished,
          RoomEvent.ParticipantConnected,
          RoomEvent.ParticipantDisconnected,
          RoomEvent.ConnectionQualityChanged,
        ].forEach((eventName) => activeRoom.on(eventName, refresh));
        activeRoom.on(RoomEvent.Disconnected, () => {
          if (mounted) {
            setConnected(false);
            setError("The call connection ended.");
          }
        });
        await activeRoom.connect(credentials.url, credentials.token);
        if (!mounted) return;
        setConnected(true);
        setConnecting(false);
        refresh();
        ticker = setInterval(() => setDuration((current) => current + 1), 1000);
        try {
          await activeRoom.localParticipant.setMicrophoneEnabled(true);
          if (mounted) setMicEnabled(true);
        } catch (deviceError) {
          console.error("Microphone access was denied or unavailable.", deviceError);
          if (mounted) setDeviceWarning("Microphone access was denied. Open browser site settings to allow it, then use the microphone button to retry.");
        }
        if (kind === "video") {
          try {
            await activeRoom.localParticipant.setCameraEnabled(true);
            if (mounted) setCameraEnabled(true);
          } catch (deviceError) {
            console.error("Camera access was denied or unavailable.", deviceError);
            if (mounted) setDeviceWarning("Camera access was denied or unavailable. The voice connection can continue without video.");
          }
        }
        refresh();
      } catch (connectError) {
        if (mounted) {
          setError(connectError.message || "The call could not be connected.");
          setConnecting(false);
        }
      }
    }

    connect();
    return () => {
      mounted = false;
      if (ticker) clearInterval(ticker);
      roomRef.current?.removeAllListeners();
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, [callId, kind]);

  async function toggleMicrophone() {
    if (!room) return;
    setDeviceWarning("");
    try {
      await room.localParticipant.setMicrophoneEnabled(!micEnabled);
      setMicEnabled((current) => !current);
    } catch (deviceError) {
      setDeviceWarning(deviceError.message || "Microphone access is unavailable.");
    }
  }

  async function toggleCamera() {
    if (!room) return;
    setDeviceWarning("");
    try {
      await room.localParticipant.setCameraEnabled(!cameraEnabled);
      setCameraEnabled((current) => !current);
    } catch (deviceError) {
      setDeviceWarning(deviceError.message || "Camera access is unavailable.");
    }
  }

  async function toggleScreenShare() {
    if (!room) return;
    setDeviceWarning("");
    try {
      await room.localParticipant.setScreenShareEnabled(!screenShareEnabled);
      setScreenShareEnabled((current) => !current);
    } catch (deviceError) {
      setDeviceWarning(deviceError.message || "Screen sharing is unavailable in this browser.");
    }
  }

  async function endCall() {
    try {
      await fetch(`/api/calls/${encodeURIComponent(callId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end" }),
      });
    } catch (endError) {
      console.error("Call end state could not be saved.", endError);
    }
    await room?.disconnect();
    onClose?.();
  }

  const hasVideo = tracks.some((item) => item.track.kind === Track.Kind.Video);

  return (
    <div aria-label="Active call" aria-modal="true" className="fixed inset-0 z-[80] overflow-y-auto bg-[#100f18]/95 p-4 text-white sm:p-7" role="dialog">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a39cff]">{kind === "video" ? "Video call" : "Voice call"}</p><p className="mt-1 text-sm text-white/70">{connecting ? "Connecting…" : connected ? `Connected · ${formatDuration(duration)}` : "Call disconnected"}</p></div>
          <p className="text-xs text-white/60">Connection: {String(quality).toLowerCase()}</p>
          <button aria-label="End call" className="grid size-10 place-items-center rounded-full text-white/70 hover:bg-white/10" onClick={endCall} type="button"><FiX aria-hidden="true" /></button>
        </header>

        {error ? <div className="mt-4 rounded-xl border border-red-300/30 bg-red-300/10 px-4 py-3 text-sm text-red-100" role="alert">{error}</div> : null}
        {deviceWarning ? <div className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100" role="status">{deviceWarning}</div> : null}

        <div className="my-6 flex-1">
          {hasVideo ? (
            <div className="grid gap-4 sm:grid-cols-2">{tracks.filter((item) => item.track.kind === Track.Kind.Video).map((item) => (
              <div className="relative rounded-2xl border border-white/10 bg-white/5 p-2" key={item.id}>
                <TrackTile item={item} />
                <p className="px-2 pb-1 pt-2 text-sm text-white/80">{item.participant.name || (item.local ? "You" : item.participant.identity)}</p>
              </div>
            ))}</div>
          ) : (
            <div className="grid min-h-[45vh] place-items-center text-center"><div><span className="mx-auto grid size-24 place-items-center rounded-full bg-[#5146e5] text-4xl font-bold">{(tracks[0]?.participant?.name || "C").slice(0, 1).toUpperCase()}</span><p className="mt-5 text-lg font-semibold">{tracks.length ? "Voice connected" : connecting ? "Joining call" : "Waiting for participants"}</p><p className="mt-2 text-sm text-white/60">{tracks.filter((item) => item.track.kind === Track.Kind.Audio).length + (micEnabled ? 1 : 0)} audio track(s) available</p></div></div>
          )}
          <div className="sr-only" aria-hidden="true">{tracks.filter((item) => item.track.kind === Track.Kind.Audio).map((item) => <TrackTile item={item} key={item.id} />)}</div>
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 pt-5">
          <Button aria-label={micEnabled ? "Mute microphone" : "Enable microphone"} className="min-w-12" disabled={!connected} onClick={toggleMicrophone} variant={micEnabled ? "secondary" : "primary"}>{micEnabled ? <FiMic aria-hidden="true" /> : <FiMicOff aria-hidden="true" />}</Button>
          {kind === "video" ? <Button aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"} disabled={!connected} onClick={toggleCamera} variant={cameraEnabled ? "secondary" : "primary"}>{cameraEnabled ? <FiVideo aria-hidden="true" /> : <FiVideoOff aria-hidden="true" />}</Button> : null}
          <Button aria-label={screenShareEnabled ? "Stop screen sharing" : "Share screen"} disabled={!connected} onClick={toggleScreenShare} variant={screenShareEnabled ? "secondary" : "primary"}><FiMonitor aria-hidden="true" /></Button>
          <Button className="bg-red-600 text-white hover:bg-red-700" onClick={endCall}><FiPhoneOff aria-hidden="true" /> End call</Button>
        </footer>
      </div>
    </div>
  );
}
