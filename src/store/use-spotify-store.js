import { create } from "zustand";

const LANYARD_REST_URL = "https://api.lanyard.rest/v1/users";
const LANYARD_WS_URL = "wss://api.lanyard.rest/socket";
const MAX_SOCKET_ATTEMPTS = 3;
const SOCKET_RETRY_DELAY_MS = 3000;

export function formatCountdown(remainingMs) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function normalizeSpotify(rawData, nowMs = Date.now()) {
  const spotify = rawData?.spotify;
  const endMs = spotify?.timestamps?.end ?? 0;
  const startMs = spotify?.timestamps?.start ?? 0;
  const isPlaying = Boolean(
    rawData?.listening_to_spotify &&
      spotify?.track_id &&
      endMs > nowMs
  );

  if (!isPlaying) {
    return {
      isPlaying: false,
      trackId: null,
      song: "",
      artist: "",
      album: "",
      albumArtUrl: "",
      trackUrl: "",
      startMs: 0,
      endMs: 0,
      durationMs: 0,
      remainingMs: 0,
    };
  }

  return {
    isPlaying: true,
    trackId: spotify.track_id,
    song: spotify.song || "Unknown Track",
    artist: spotify.artist || "Unknown Artist",
    album: spotify.album || "",
    albumArtUrl: spotify.album_art_url || "",
    trackUrl: `https://open.spotify.com/track/${spotify.track_id}`,
    startMs,
    endMs,
    durationMs: Math.max(0, endMs - startMs),
    remainingMs: Math.max(0, endMs - nowMs),
  };
}

let ws = null;
let heartbeatTimer = null;
let reconnectTimer = null;
let countdownTimer = null;
let activeUserId = null;
let isDestroyed = false;
let connectionAttempts = 0;

function stopCountdown() {
  clearInterval(countdownTimer);
  countdownTimer = null;
}

function startCountdown(get) {
  if (countdownTimer) return;
  countdownTimer = setInterval(() => get().tickCountdown(), 1000);
}

export const useSpotifyStore = create((set, get) => ({
  status: "idle", // "idle" | "connecting" | "live" | "error"
  isConnecting: false,
  isPlaying: false,
  trackId: null,
  song: "",
  artist: "",
  album: "",
  albumArtUrl: "",
  trackUrl: "",
  startMs: 0,
  endMs: 0,
  durationMs: 0,
  remainingMs: 0,

  // Popup state
  isPopupOpen: false,
  lastAutoOpenedTrackId: null,

  closePopup: () => set({ isPopupOpen: false }),

  applyPresencePayload: (rawData, isInitial) => {
    const next = normalizeSpotify(rawData, Date.now());
    const { lastAutoOpenedTrackId, isPopupOpen } = get();

    let nextPopupOpen = isPopupOpen;
    let nextAutoTrackId = lastAutoOpenedTrackId;

    if (next.isPlaying) {
      if (next.trackId !== lastAutoOpenedTrackId) {
        nextPopupOpen = !isInitial;
        nextAutoTrackId = next.trackId;
      }
    } else {
      // Never show floating popup when not listening
      nextPopupOpen = false;
    }

    if (next.isPlaying) {
      startCountdown(get);
    } else {
      stopCountdown();
    }

    set({
      status: "live",
      isConnecting: false,
      ...next,
      isPopupOpen: nextPopupOpen,
      lastAutoOpenedTrackId: nextAutoTrackId,
    });
  },

  tickCountdown: () => {
    const { isPlaying, endMs } = get();
    if (!isPlaying) {
      stopCountdown();
      return;
    }

    const now = Date.now();
    if (now >= endMs) {
      stopCountdown();
      set({
        isPlaying: false,
        remainingMs: 0,
        isPopupOpen: false,
      });
      return;
    }

    set({ remainingMs: endMs - now });
  },

  connect: (userId) => {
    if (!userId) return;
    activeUserId = userId;
    isDestroyed = false;
    connectionAttempts = 0;

    clearTimeout(reconnectTimer);
    clearInterval(heartbeatTimer);
    stopCountdown();
    if (ws) {
      ws.onclose = null;
      ws.onerror = null;
      ws.onopen = null;
      ws.close();
      ws = null;
    }

    set({ status: "connecting", isConnecting: true });

    // 1. Fast initial REST snapshot
    fetch(`${LANYARD_REST_URL}/${userId}`)
      .then((res) => res.json())
      .then((json) => {
        if (!isDestroyed && json?.success && json?.data) {
          get().applyPresencePayload(json.data, true);
        }
      })
      .catch(() => {});

    // 2. Real-time WebSocket updates
    const stopTimers = () => {
      clearInterval(heartbeatTimer);
      clearTimeout(reconnectTimer);
      stopCountdown();
      heartbeatTimer = null;
      reconnectTimer = null;
      countdownTimer = null;
    };

    const failConnection = () => {
      isDestroyed = true;
      stopTimers();
      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.onopen = null;
        ws.close();
        ws = null;
      }
      set({
        status: "error",
        isConnecting: false,
        isPlaying: false,
        remainingMs: 0,
        isPopupOpen: false,
      });
    };

    const openSocket = () => {
      if (isDestroyed) return;
      if (connectionAttempts >= MAX_SOCKET_ATTEMPTS) {
        failConnection();
        return;
      }

      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.onopen = null;
        ws.close();
      }

      connectionAttempts += 1;
      const socket = new WebSocket(LANYARD_WS_URL);
      ws = socket;
      let wasOpen = false;
      let retryScheduled = false;

      const retryOrFail = () => {
        if (retryScheduled || isDestroyed || ws !== socket) return;
        retryScheduled = true;
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;

        if (wasOpen) {
          connectionAttempts = 0;
          set({ status: "connecting", isConnecting: true });
        }

        if (connectionAttempts >= MAX_SOCKET_ATTEMPTS) {
          failConnection();
          return;
        }

        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          openSocket();
        }, SOCKET_RETRY_DELAY_MS);
      };

      socket.onopen = () => {
        if (isDestroyed || ws !== socket) return;
        wasOpen = true;
        connectionAttempts = 0;
        set({ status: "live", isConnecting: false });
      };

      socket.onmessage = (event) => {
        if (isDestroyed || ws !== socket) return;
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        // op 1: Hello -> start heartbeat & subscribe to user
        if (payload.op === 1 && payload.d?.heartbeat_interval) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ op: 3 }));
            }
          }, payload.d.heartbeat_interval);

          socket.send(
            JSON.stringify({
              op: 2,
              d: { subscribe_to_id: activeUserId },
            })
          );
        }

        // op 0: Event (INIT_STATE or PRESENCE_UPDATE)
        if (payload.op === 0 && payload.d) {
          get().applyPresencePayload(payload.d);
        }
      };

      socket.onclose = retryOrFail;

      socket.onerror = retryOrFail;
    };

    openSocket();
  },

  disconnect: () => {
    isDestroyed = true;
    clearInterval(heartbeatTimer);
    clearTimeout(reconnectTimer);
    stopCountdown();
    connectionAttempts = 0;
    if (ws) {
      ws.onclose = null;
      ws.onerror = null;
      ws.onopen = null;
      ws.close();
      ws = null;
    }
    set({ isConnecting: false });
  },
}));
