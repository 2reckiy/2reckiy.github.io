import { useEffect } from "react";
import { formatCountdown, useSpotifyStore } from "../../../store/use-spotify-store";
import SpotifyLogo from "../../../assets/icons/spotify-logo.svg?react";
import styles from "./spotify-popup.module.css";

const positions = new Set(["top-right", "top-left", "bottom-right", "bottom-left"]);
const positionClasses = {
  "top-right": "topRight",
  "top-left": "topLeft",
  "bottom-right": "bottomRight",
  "bottom-left": "bottomLeft",
};

export default function SpotifyPopup({ duration = 6, position = "bottom-right" }) {
  const isPlaying = useSpotifyStore((s) => s.isPlaying);
  const isPopupOpen = useSpotifyStore((s) => s.isPopupOpen);
  const trackId = useSpotifyStore((s) => s.trackId);
  const song = useSpotifyStore((s) => s.song);
  const artist = useSpotifyStore((s) => s.artist);
  const album = useSpotifyStore((s) => s.album);
  const albumArtUrl = useSpotifyStore((s) => s.albumArtUrl);
  const trackUrl = useSpotifyStore((s) => s.trackUrl);
  const durationMs = useSpotifyStore((s) => s.durationMs);
  const closePopup = useSpotifyStore((s) => s.closePopup);
  const popupPosition = positions.has(position) ? position : "bottom-right";

  useEffect(() => {
    if (!isPopupOpen) return undefined;
    const timeout = window.setTimeout(closePopup, Math.max(0, duration) * 1000);
    return () => window.clearTimeout(timeout);
  }, [duration, isPopupOpen, trackId, closePopup]);

  if (!isPlaying || !isPopupOpen) return null;

  return (
    <aside
      className={`${styles.popup} ${styles[positionClasses[popupPosition]]}`}
      role="status"
      aria-label="Now playing on Spotify"
    >
      <div className={styles.header}>
        <span className={styles.badge}><SpotifyLogo className={styles.spotifyLogo} aria-hidden="true" /> Now playing</span>
        <button type="button" onClick={closePopup} className={styles.close} aria-label="Close Spotify notification">×</button>
      </div>
      <div className={styles.body}>
        {albumArtUrl && <img src={albumArtUrl} alt={`${song} album cover`} className={styles.art} />}
        <div className={styles.details}>
          <div className={styles.song}>{song}</div>
          <div className={styles.artist}>{artist}</div>
          {album && <div className={styles.album}>{album}</div>}
          <div className={styles.duration}>Duration: <strong>{formatCountdown(durationMs)}</strong></div>
        </div>
      </div>
      {trackUrl && <a href={trackUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>Open on Spotify</a>}
    </aside>
  );
}
