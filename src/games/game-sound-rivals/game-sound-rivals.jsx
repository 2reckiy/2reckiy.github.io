import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from './store';
import { SoundComparator } from './components/sound-comporator/sound-comparator';
import { ROUTES } from './routes';
import styles from './game-sound-rivals.module.css';


function MetricTile({ label, value, accent }) {
  return (
    <div className={styles.metricTile}>
      <div className={styles.metricLabel} style={{color: accent }}>{label}</div>
      <div className={styles.metricValue}>{String(value)}</div>
    </div>
  );
}

const DURATION_OPTIONS = [3000, 4000, 5000];

export function GameSoundRivals() {
  const currentRoute = useGameStore((s) => s.currentRoute);
  const setCurrentRoute = useGameStore((s) => s.setCurrentRoute);

  const initManager = useGameStore((s) => s.initManager);
  const isRecording = useGameStore((s) => s.isRecording);
  const recordingDurationMs = useGameStore((s) => s.recordingDurationMs);
  const elapsedRatio = useGameStore((s) => s.elapsedRatio);
  const liveWaveform = useGameStore((s) => s.liveWaveform);
  const entities = useGameStore((s) => s.entities);
  const activeEntityId = useGameStore((s) => s.activeEntityId);
  const error = useGameStore((s) => s.error);

  const setRecordingDurationMs = useGameStore((s) => s.setRecordingDurationMs);
  const setActiveEntityId = useGameStore((s) => s.setActiveEntityId);
  const syncRecordingFrame = useGameStore((s) => s.syncRecordingFrame);
  const startRecording = useGameStore((s) => s.startRecording);
  const stopRecordingEarly = useGameStore((s) => s.stopRecordingEarly);
  const getReplayUrl = useGameStore((s) => s.getReplayUrl);
  const releaseReplayUrl = useGameStore((s) => s.releaseReplayUrl);
  const deleteEntity = useGameStore((s) => s.deleteEntity);
  const getAudioBlob = useGameStore((s) => s.getAudioBlob);

  const audioRef = useRef(null);
  const replayUrlRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    initManager();
    return () => {
      if (replayUrlRef.current) {
        releaseReplayUrl(replayUrlRef.current);
        replayUrlRef.current = null;
      }
    };
  }, [initManager, releaseReplayUrl]);

  useEffect(() => {
    if (!isRecording) return undefined;
    let rafId = 0;

    const tick = () => {
      syncRecordingFrame();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRecording, syncRecordingFrame]);

  const activeEntity = useMemo(
    () => entities.find((item) => item.id === activeEntityId) || entities[0] || null,
    [entities, activeEntityId]
  );

  const handleReplay = async (audioId) => {
    if (!audioId) return;

    if (replayUrlRef.current) {
      releaseReplayUrl(replayUrlRef.current);
      replayUrlRef.current = null;
    }

    const url = await getReplayUrl(audioId);
    if (!url || !audioRef.current) return;

    replayUrlRef.current = url;
    audioRef.current.src = url;
    setIsPlaying(true);
    audioRef.current.play().catch(() => setIsPlaying(false));
  };

  const handleExport = async (entity) => {
    if (!entity?.audioId || isExporting) return;

    setIsExporting(true);
    try {
      const blob = await getAudioBlob(entity.audioId);
      if (!blob) return;

      const mimeType = blob.type || 'audio/webm';
      const ext = mimeType.includes('mp4')
        ? 'm4a'
        : mimeType.includes('ogg')
        ? 'ogg'
        : mimeType.includes('wav')
        ? 'wav'
        : 'webm';

      const safeName = `${(entity.label || 'sound')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}.${ext}`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = safeName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={styles.page}>
      <audio
        ref={audioRef}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Top minimal bar */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.dotPurple} />
          <span className={styles.dotBlue} />
          <span className={styles.dotPink} />
          <span className={styles.title}>Sound Mock Studio</span>
        </div>

        <nav className={styles.navGroup} aria-label="Views">
          <button
            type="button"
            onClick={() => setCurrentRoute(ROUTES.STUDIO)}
            className={`${styles.navBtn} ${
              currentRoute === ROUTES.STUDIO ? styles.navBtnActive : ''
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => setCurrentRoute(ROUTES.COMPARATOR)}
            className={`${styles.navBtn} ${
              currentRoute === ROUTES.COMPARATOR ? styles.navBtnActive : ''
            }`}
          >
            Comparator
          </button>
        </nav>


        <div className={styles.durationGroup}>
          {DURATION_OPTIONS.map((ms) => {
            const active = recordingDurationMs === ms;
            return (
              <button
                key={ms}
                type="button"
                disabled={isRecording}
                onClick={() => setRecordingDurationMs(ms)}
                className={`${styles.durationBtn} ${
                  active ? styles.durationBtnActive : ''
                }`}
              >
                {ms / 1000}s
              </button>
            );
          })}
        </div>
      </header>

      {error && <div className={styles.errorBanner}>{error}</div>}

      {/* Main content */}
      <main className={styles.main}>
        {currentRoute === ROUTES.STUDIO ? (
          <div className={styles.studioLayout}>
            <div className={styles.studioMainCol}>
              {activeEntity ? (
                <section
                  className={styles.entityCard}
                  style={{
                    borderColor: activeEntity.accentColor,
                    boxShadow: `0 12px 32px ${activeEntity.accentColor}26`,
                  }}
                >
                  <div className={styles.entityTop}>
                    <div>
                      <div className={styles.badgeRow}>
                        <span
                          className={styles.accentTag}
                          style={{
                            background: `${activeEntity.accentColor}18`,
                            color: activeEntity.accentColor,
                          }}
                        >
                          MOCK ENTITY
                        </span>
                        <span className={styles.seedTag}>{activeEntity.audioData.seed}</span>
                      </div>
                      <h2 className={styles.entityTitle}>{activeEntity.label}</h2>
                      <div className={styles.audioIdText}>audioId: {activeEntity.audioId}</div>
                    </div>

                    <div className={styles.actionRow}>
                    <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => handleExport(activeEntity)}
                        className={styles.exportBtn}
                      >
                        {isExporting ? 'Exporting...' : 'Export'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReplay(activeEntity.audioId)}
                        className={styles.replayBtn}
                      >
                        {isPlaying ? 'Playing...' : 'Replay Audio'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntity(activeEntity.id)}
                        className={styles.deleteBtn}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Envelope preview */}
                  <div className={styles.envelopeBox}>
                    {activeEntity.audioData.envelope.map((val, idx) => (
                      <div
                        key={idx}
                        style={{
                          height: `${Math.max(8, Math.round(val * 100))}%`,
                          background:
                            idx % 3 === 0
                              ? '#8b5cf6'
                              : idx % 3 === 1
                              ? '#06b6d4'
                              : '#ec4899',
                          flex: 1,
                          borderRadius: 3,
                          opacity: 0.88,
                        }}
                      />
                    ))}
                  </div>

                  {/* All parsed audio metrics */}
                  <div className={styles.metricsGrid}>
                    <MetricTile label="Duration" value={`${activeEntity.audioData.durationSec}s`} accent="#8b5cf6" />
                    <MetricTile label="RMS Energy" value={activeEntity.audioData.rmsEnergy} accent="#06b6d4" />
                    <MetricTile label="Peak" value={activeEntity.audioData.peakAmplitude} accent="#ec4899" />
                    <MetricTile label="Dynamic Range" value={activeEntity.audioData.dynamicRange} accent="#8b5cf6" />
                    <MetricTile label="Active Ratio" value={activeEntity.audioData.activeSoundRatio} accent="#06b6d4" />
                    <MetricTile label="ZCR" value={activeEntity.audioData.zeroCrossingRate} accent="#ec4899" />
                    <MetricTile label="Est. Pitch" value={`${activeEntity.audioData.estimatedPitchHz} Hz`} accent="#8b5cf6" />
                    <MetricTile label="Transients" value={activeEntity.audioData.transientCount} accent="#06b6d4" />
                    <MetricTile
                      label="Bands (L / M / H)"
                      value={`${activeEntity.audioData.bands.low} / ${activeEntity.audioData.bands.mid} / ${activeEntity.audioData.bands.high}`}
                      accent="#ec4899"
                    />
                    <MetricTile label="Sample Rate" value={`${activeEntity.audioData.sampleRate} Hz`} accent="#8b5cf6" />
                  </div>
                </section>
              ) : (
                <div className={styles.emptyState}>
                  Press the neon button below to record a sound and generate a mock entity.
                </div>
              )}
            </div>

            {/* Saved sounds / entities list */}
            {entities.length > 0 && (
              <aside className={styles.listSection}>
                <div className={styles.listHeading}>Stored Sounds ({entities.length})</div>
                <div className={styles.listColumn}>
                  {entities.map((item) => {
                    const selected = item.id === activeEntity?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveEntityId(item.id)}
                        className={styles.listChip}
                        style={{
                          borderColor: selected ? item.accentColor : '#e5e7eb',
                          background: selected ? `${item.accentColor}14` : '#ffffff',
                        }}
                      >
                        <span
                            className={styles.listDot}
                            style={{ background: item.accentColor }}
                        />
                        <span className={styles.chipTitle}>{item.label}</span>
                        <span className={styles.chipMeta}>{item.audioData.durationSec}s</span>
                      </button>
                    );
                  })}
                </div>
              </aside>
            )}
          </div>
        ) : (
          <SoundComparator />
        )}
      </main>

      {/* Bottom-center control: big round record button OR live audio graphic */}
      <div className={styles.bottomDock}>
        {!isRecording ? (
          <button
            type="button"
            aria-label="Start recording"
            onClick={() => startRecording()}
            className={styles.roundRecordBtn}
          >
            REC
          </button>
        ) : (
          <div className={styles.liveGraphicBox}>
            <div className={styles.liveProgressTrack}>
              <div
                className={styles.liveProgressFill}
                style={{
                  width: `${Math.round(elapsedRatio * 100)}%`,
                }}
              />
            </div>

            <div className={styles.liveBarsRow}>
              {liveWaveform.map((amp, i) => (
                <div
                  key={i}
                  style={{
                    width: 5,
                    height: `${Math.max(8, Math.round(amp * 100))}%`,
                    borderRadius: 999,
                    background:
                      i % 3 === 0
                        ? '#8b5cf6'
                        : i % 3 === 1
                        ? '#06b6d4'
                        : '#ec4899',
                    transition: 'height 50ms linear',
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={stopRecordingEarly}
              className={styles.stopBtn}
            >
              Stop
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
