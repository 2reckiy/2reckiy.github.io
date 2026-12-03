import { useState } from "react";
import { formatCountdown, useSpotifyStore } from "../../../store/use-spotify-store";
import SpotifyLogo from "../../../assets/icons/spotify-logo.svg?react";
import styles from "./spotify-widget.module.css";
import { ExternalLinkIcon } from 'lucide-react';

export default function SpotifyWidget({ compact = false, showListeningLabel = false, className = "" }) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const isPlaying = useSpotifyStore((s) => s.isPlaying);
  const isConnecting = useSpotifyStore((s) => s.isConnecting);
  const status = useSpotifyStore((s) => s.status);
  const song = useSpotifyStore((s) => s.song);
  const artist = useSpotifyStore((s) => s.artist);
  const album = useSpotifyStore((s) => s.album);
  const albumArtUrl = useSpotifyStore((s) => s.albumArtUrl);
  const trackUrl = useSpotifyStore((s) => s.trackUrl);
  const durationMs = useSpotifyStore((s) => s.durationMs);
  const remainingMs = useSpotifyStore((s) => s.remainingMs);

  if (!isPlaying) {
    if (isConnecting) {
      return <div className={`${styles.widget} ${styles.connectionState} ${compact ? styles.compact : ""} ${className}`} role="progressbar" aria-label="Connecting to Spotify">
        <span className={styles.spinner} aria-hidden="true" />
      </div>;
    }

    if (status === "error") {
      return <div className={`${styles.widget} ${styles.offline} ${compact ? styles.compact : ""} ${className}`} aria-live="polite" aria-label="Spotify error">
        <SpotifyLogo className={`${styles.spotifyLogo} ${styles.errorLogo}`} aria-hidden="true" />
        <span className={styles.errorText}>error</span>
      </div>;
    }

    return <div className={`${styles.widget} ${styles.offline} ${compact ? styles.compact : ""} ${className}`} aria-live="polite" aria-label="Spotify offline">
      <SpotifyLogo className={styles.spotifyLogo} aria-hidden="true" />
      <span className={styles.offlineText}>Offline</span>
    </div>;
  }

  return (
    <div className={`${styles.widgetContainer} ${compact ? styles.compact : ""} ${className}`}>
      {showListeningLabel && <div className={styles.listeningLabel}>
        <SpotifyLogo className={styles.spotifyLogo} aria-hidden="true" />
        <span>Listening to Spotify</span>
      </div>}
      <button
        type="button"
        onClick={() => setIsDetailsOpen((open) => !open)}
        className={styles.widget}
        title={`${artist} - ${song}`}
        aria-expanded={isDetailsOpen}
        aria-haspopup="dialog"
      >
        {albumArtUrl && <img src={albumArtUrl} alt={`${song} cover`} className={styles.art} />}
        <span className={styles.meta}>
          <span className={styles.song}>{song}</span>
          <span className={styles.artist}>{artist}</span>
        </span>
        <span className={styles.countdown} aria-label={`${formatCountdown(remainingMs)} remaining`}>
          -{formatCountdown(remainingMs)}
        </span>
      </button>

      {isDetailsOpen && <section className={styles.popover} role="dialog" aria-label="Spotify track details">
        <div className={styles.popoverHeader}>
          <div className={styles.logoContainer}>
            {trackUrl ? (
              <>
                <SpotifyLogo className={styles.spotifyLogo} aria-hidden="true" />
                <a href={trackUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>Open on Spotify <ExternalLinkIcon className={styles.externalLinkIcon} /></a>
              </>
            ) : (
              <SpotifyLogo className={styles.spotifyLogo} aria-hidden="true" />
            )}
          </div>
          <button type="button" onClick={() => setIsDetailsOpen(false)} className={styles.close} aria-label="Close track details">×</button>
        </div>
        <div className={styles.popoverBody}>
          {albumArtUrl && <img src={albumArtUrl} alt={`${song} album cover`} className={styles.popoverArt} />}
          <div className={styles.popoverDetails}>
            <strong className={styles.popoverSong}>{song}</strong>
            <span className={styles.popoverArtist}>{artist}</span>
            {album && <span className={styles.popoverAlbum}>{album}</span>}
            <span className={styles.duration}>Duration: {formatCountdown(durationMs)}</span>
          </div>
        </div>
      </section>}
    </div>
  );
}
