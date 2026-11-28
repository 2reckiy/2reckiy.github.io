import React, { useMemo, useRef, useState } from 'react';
import { useGameStore } from '../../store';
import styles from './sound-comparator.module.css';

export function SoundComparator() {
  const entities = useGameStore((s) => s.entities);
  const isRecording = useGameStore((s) => s.isRecording);
  const targetEntityId = useGameStore((s) => s.targetEntityId);
  const candidateEntityId = useGameStore((s) => s.candidateEntityId);
  const matchThreshold = useGameStore((s) => s.matchThreshold);
  const relativeToSelf = useGameStore((s) => s.relativeToSelf);
  const metricWeights = useGameStore((s) => s.metricWeights);

  const setTargetEntityId = useGameStore((s) => s.setTargetEntityId);
  const setCandidateEntityId = useGameStore((s) => s.setCandidateEntityId);
  const setMatchThreshold = useGameStore((s) => s.setMatchThreshold);
  const setRelativeToSelf = useGameStore((s) => s.setRelativeToSelf);
  const setMetricWeight = useGameStore((s) => s.setMetricWeight);
  const resetComparatorSettings = useGameStore((s) => s.resetComparatorSettings);
  const recordAndAssignRole = useGameStore((s) => s.recordAndAssignRole);
  const uploadAndAssignTarget = useGameStore((s) => s.uploadAndAssignTarget);
  const getReplayUrl = useGameStore((s) => s.getReplayUrl);
  const releaseReplayUrl = useGameStore((s) => s.releaseReplayUrl);
  const evaluateComparison = useGameStore((s) => s.evaluateComparison);

  const audioRef = useRef(null);
  const replayUrlRef = useRef(null);
  const [playingId, setPlayingId] = useState(null);

  const targetEntity = useMemo(
    () => entities.find((e) => e.id === targetEntityId) || entities[0] || null,
    [entities, targetEntityId]
  );

  const candidateEntity = useMemo(
    () =>
      entities.find((e) => e.id === candidateEntityId) ||
      entities.find((e) => e.id !== targetEntity?.id) ||
      entities[0] ||
      null,
    [entities, candidateEntityId, targetEntity]
  );

  const comparison = useMemo(
    () => evaluateComparison(targetEntity, candidateEntity),
    [
      evaluateComparison,
      targetEntity,
      candidateEntity,
      relativeToSelf,
      metricWeights,
      matchThreshold,
    ]
  );

  const handlePlay = async (entity) => {
    if (!entity?.audioId) return;
    if (replayUrlRef.current) {
      releaseReplayUrl(replayUrlRef.current);
      replayUrlRef.current = null;
    }
    const url = await getReplayUrl(entity.audioId);
    if (!url || !audioRef.current) return;
    replayUrlRef.current = url;
    audioRef.current.src = url;
    setPlayingId(entity.id);
    audioRef.current.play().catch(() => setPlayingId(null));
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      await uploadAndAssignTarget(file);
    }
  };

  return (
    <section className={styles.wrapper}>
      <audio
        ref={audioRef}
        onEnded={() => setPlayingId(null)}
        onPause={() => setPlayingId(null)}
      />

      <div className={styles.topBar}>
        <div className={styles.headingGroup}>
          <span className={styles.kicker}>Side-by-Side Target Match</span>
          <h2 className={styles.title}>Target Sound vs. Candidate Recording</h2>
        </div>

        {comparison ? (
          <div className={styles.scoreBanner}>
            <div>
              <div className={styles.kicker}>Similarity</div>
              <div className={styles.scoreNumber}>{comparison.score}%</div>
            </div>
            <span
              className={`${styles.matchPill} ${
                comparison.isMatch ? styles.matchYes : styles.matchNo
              }`}
            >
              {comparison.isMatch
                ? `Match (>= ${comparison.threshold}%)`
                : `Below ${comparison.threshold}%`}
            </span>
          </div>
        ) : (
          <div className={styles.scoreBanner}>
            <span className={styles.metricVals}>Record or select sounds to compare</span>
          </div>
        )}
      </div>

      {/* Side-by-side Target vs Candidate */}
      <div className={styles.sideBySideGrid}>
        <SoundSlotCard
          variant="target"
          badge="TARGET SOUND"
          entities={entities}
          selectedEntity={targetEntity}
          isRecording={isRecording}
          playingId={playingId}
          envelope={comparison?.targetEnvelope || targetEntity?.audioData?.envelope || []}
          barColor="#8b5cf6"
          allowFileUpload
          onSelect={setTargetEntityId}
          onRecord={() => recordAndAssignRole('target')}
          onUploadFile={handleFileChange}
          onPlay={handlePlay}
        />

        <SoundSlotCard
          variant="candidate"
          badge="CANDIDATE RECORDING"
          entities={entities}
          selectedEntity={candidateEntity}
          isRecording={isRecording}
          playingId={playingId}
          envelope={comparison?.candidateEnvelope || candidateEntity?.audioData?.envelope || []}
          barColor="#06b6d4"
          onSelect={setCandidateEntityId}
          onRecord={() => recordAndAssignRole('candidate')}
          onPlay={handlePlay}
        />
      </div>

      {/* Compared parameters breakdown */}
      {comparison && (
        <div className={styles.metricsTable}>
          {comparison.breakdown.map((item) => (
            <div key={item.key} className={styles.metricRow}>
              <div className={styles.metricTop}>
                <span>{item.label}</span>
                <span className={styles.metricSim}>
                  {item.similarityPct}% (w:{item.weight})
                </span>
              </div>
              <div className={styles.simTrack}>
                <div
                  className={styles.simFill}
                  style={{ width: `${item.similarityPct}%` }}
                />
              </div>
              <div className={styles.metricVals}>
                <span>T: {String(item.targetRaw)}</span>
                <span>C: {String(item.candidateRaw)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Experiment settings: threshold, self-relative mode, metric weights */}
      <div className={styles.experimentBox}>
        <div className={styles.experimentHeader}>
          <h3 className={styles.experimentTitle}>Comparison & Weight Tuning</h3>
          <div className={styles.controlsRow}>
            <label className={styles.toggleLabel}>
              <input
                type="checkbox"
                checked={relativeToSelf}
                onChange={(e) => setRelativeToSelf(e.target.checked)}
              />
              Relative to Own Profile
            </label>

            <label className={styles.toggleLabel}>
              Threshold: {matchThreshold}%
              <input
                type="range"
                min={10}
                max={95}
                step={1}
                value={matchThreshold}
                onChange={(e) => setMatchThreshold(e.target.value)}
              />
            </label>

            <button
              type="button"
              className={styles.actionBtnSecondary}
              onClick={resetComparatorSettings}
            >
              Reset Weights
            </button>
          </div>
        </div>

        <div className={styles.slidersGrid}>
          {comparison?.breakdown.map((item) => (
            <label key={item.key} className={styles.sliderItem}>
              <span className={styles.sliderTop}>
                <span>{item.label}</span>
                <span>{metricWeights[item.key] ?? 0}</span>
              </span>
              <input
                type="range"
                min={0}
                max={50}
                step={1}
                value={metricWeights[item.key] ?? 0}
                onChange={(e) => setMetricWeight(item.key, e.target.value)}
              />
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}

function SoundSlotCard({
  variant,
  badge,
  entities,
  selectedEntity,
  isRecording,
  playingId,
  envelope,
  barColor,
  allowFileUpload = false,
  onSelect,
  onRecord,
  onUploadFile,
  onPlay,
}) {
  const data = selectedEntity?.audioData;

  return (
    <div
      className={`${styles.slotCard} ${
        variant === 'target' ? styles.slotTarget : styles.slotCandidate
      }`}
    >
      <div className={styles.slotHeader}>
        <span
          className={
            variant === 'target' ? styles.slotBadgeTarget : styles.slotBadgeCandidate
          }
        >
          {badge}
        </span>
        {selectedEntity && (
          <button
            type="button"
            className={styles.actionBtnSecondary}
            onClick={() => onPlay(selectedEntity)}
          >
            {playingId === selectedEntity.id ? 'Playing...' : 'Replay'}
          </button>
        )}
      </div>

      <select
        className={styles.selectInput}
        value={selectedEntity?.id || ''}
        onChange={(e) => onSelect(e.target.value)}
        disabled={entities.length === 0}
      >
        {entities.length === 0 ? (
          <option value="">No stored sounds yet</option>
        ) : (
          entities.map((ent) => (
            <option key={ent.id} value={ent.id}>
              {ent.label} ({ent.audioData?.durationSec ?? 0}s)
            </option>
          ))
        )}
      </select>

      <div className={styles.sourceActions}>
        <button
          type="button"
          className={styles.actionBtn}
          disabled={isRecording}
          onClick={onRecord}
        >
          {isRecording ? 'Recording...' : 'Record New'}
        </button>

        {allowFileUpload && (
          <label className={styles.uploadLabel}>
            Upload Target File
            <input
              type="file"
              accept="audio/*"
              className={styles.hiddenInput}
              onChange={onUploadFile}
            />
          </label>
        )}
      </div>

      {/* Wave / envelope graphic */}
      <div className={styles.wavePanel}>
        <div className={styles.waveLabel}>
          <span>Envelope Graphic</span>
          <span>{data ? `${data.durationSec}s · ${data.seed}` : '—'}</span>
        </div>
        <div className={styles.waveBars}>
          {(envelope.length > 0 ? envelope : new Array(32).fill(0)).map((amp, idx) => (
            <div
              key={idx}
              className={styles.waveBar}
              style={{
                height: `${Math.max(6, Math.round((Number(amp) || 0) * 100))}%`,
                background: idx % 4 === 3 ? '#ec4899' : barColor,
              }}
            />
          ))}
        </div>
      </div>

      {/* Key parsed data readout */}
      {data && (
        <div className={styles.metricVals}>
          <span>RMS: {data.rmsEnergy}</span>
          <span>Peak: {data.peakAmplitude}</span>
          <span>Pitch: {data.estimatedPitchHz}Hz</span>
          <span>ZCR: {data.zeroCrossingRate}</span>
        </div>
      )}
    </div>
  );
}