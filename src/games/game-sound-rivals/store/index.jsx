import { create } from 'zustand';
import { SoundStudioManager } from "../engine/SoundSystem";
import { ROUTES } from '../routes';

export const useGameStore = create((set, get) => ({
  currentRoute: ROUTES.STUDIO,

  // Top-level reactive slices
  manager: null,
  isRecording: false,
  recordingDurationMs: 4000,
  elapsedRatio: 0,
  liveWaveform: new Array(48).fill(0),
  entities: [],
  activeEntityId: null,
  isHydrated: false,
  error: null,

  // Comparator slices
  targetEntityId: null,
  candidateEntityId: null,
  matchThreshold: 70,
  relativeToSelf: false,
  metricWeights: {
    rmsEnergy: 18,
    peakAmplitude: 10,
    dynamicRange: 10,
    activeSoundRatio: 12,
    zeroCrossingRate: 10,
    estimatedPitchHz: 12,
    transientCount: 8,
    bands: 10,
    envelope: 18,

    modulation: 16,
    sliceProgression: 14
  },

  // Actions
  setCurrentRoute: (route) => {
    const validRoutes = Object.values(ROUTES);
    if (validRoutes.includes(route)) {
      set({ currentRoute: route });
    }
  },

  initManager: (options = {}) => {
    const existing = get().manager;
    if (existing) return existing;

    const manager = new SoundStudioManager(options);
    const loadedEntities = manager.loadEntitiesFromLocalStorage();

    set({
      manager,
      entities: loadedEntities,
      activeEntityId: loadedEntities[0]?.id || null,
      isHydrated: true,
      error: null,

      // Comparator
      targetEntityId: null,
      candidateEntityId: null,
    });

    return manager;
  },

  setRecordingDurationMs: (durationMs) => {
    set({ recordingDurationMs: durationMs });
  },

  setActiveEntityId: (entityId) => {
    set({ activeEntityId: entityId });
  },

  syncRecordingFrame: () => {
    const { manager, isRecording } = get();
    if (!manager || !isRecording) return;

    set({
      elapsedRatio: manager.getElapsedRatio(),
      liveWaveform: manager.getLiveWaveform(48),
    });
  },

  startRecording: async (customDurationMs) => {
    const manager = get().manager || get().initManager();
    const durationMs = customDurationMs ?? get().recordingDurationMs;

    set({
      isRecording: true,
      elapsedRatio: 0,
      liveWaveform: new Array(48).fill(0),
      error: null,
    });

    try {
      const clip = await manager.startRecording(durationMs);
      set({
        isRecording: false,
        elapsedRatio: 1,
        liveWaveform: new Array(48).fill(0),
      });

      if (!clip) return null;

      const createdEntity = await manager.processRecordedClip(clip);
      set({
        entities: [...manager.entities],
        activeEntityId: createdEntity.id,
        error: null,
      });

      return createdEntity;
    } catch (err) {
      set({
        isRecording: false,
        elapsedRatio: 0,
        liveWaveform: new Array(48).fill(0),
        error: err?.message || 'Recording or parsing failed.',
      });
      return null;
    }
  },

  stopRecordingEarly: () => {
    const { manager, isRecording } = get();
    if (manager && isRecording) {
      manager.stopRecording();
    }
  },

  getReplayUrl: async (audioId) => {
    const manager = get().manager || get().initManager();
    return manager.getReplayUrl(audioId);
  },

  releaseReplayUrl: (url) => {
    const { manager } = get();
    if (manager) {
      manager.releaseReplayUrl(url);
    }
  },

  getAudioBlob: async (audioId) => {
    const manager = get().manager || get().initManager();
    return manager.blobStorage.getBlob(audioId);
  },

  deleteEntity: async (entityId) => {
    const manager = get().manager || get().initManager();
    const updated = await manager.deleteEntity(entityId);
    const currentActive = get().activeEntityId;

    set({
      entities: updated,
      activeEntityId:
        currentActive === entityId ? (updated[0]?.id || null) : currentActive,
      // Comparator
      targetEntityId: null,
      candidateEntityId: null,
    });
  },

  // Comparator actions
  setTargetEntityId: (entityId) => {
    set({ targetEntityId: entityId });
  },

  setCandidateEntityId: (entityId) => {
    set({ candidateEntityId: entityId });
  },

  setMatchThreshold: (matchThreshold) => {
    set({ matchThreshold: Number(matchThreshold) });
  },

  setRelativeToSelf: (relativeToSelf) => {
    set({ relativeToSelf: Boolean(relativeToSelf) });
  },

  setMetricWeight: (metricKey, value) => {
    set((state) => ({
      metricWeights: {
        ...state.metricWeights,
        [metricKey]: Math.max(0, Math.min(100, Number(value))),
      },
    }));
  },

  resetComparatorSettings: () => {
    const manager = get().manager || get().initManager();
    set({
      matchThreshold: 70,
      relativeToSelf: false,
      metricWeights: { ...manager.comparator.defaultWeights },
    });
  },

  recordAndAssignRole: async (role, customDurationMs) => {
    const created = await get().startRecording(customDurationMs);
    if (!created) return null;

    if (role === 'target') {
      set({ targetEntityId: created.id });
    } else if (role === 'candidate') {
      set({ candidateEntityId: created.id });
    }
    return created;
  },

  uploadAndAssignTarget: async (file) => {
    if (!file) return null;
    const manager = get().manager || get().initManager();

    set({ error: null });
    try {
      const entity = await manager.createEntityFromBlob(file, {
        mimeType: file.type || 'audio/*',
        labelPrefix: file.name?.replace(/\.[^.]+$/, '') || 'Uploaded Target',
      });
      set({
        entities: [...manager.entities],
        activeEntityId: entity.id,
        targetEntityId: entity.id,
        error: null,
      });
      return entity;
    } catch (err) {
      set({ error: err?.message || 'Failed to import target audio file.' });
      return null;
    }
  },

  evaluateComparison: (targetEntity, candidateEntity) => {
    const manager = get().manager || get().initManager();
    if (!targetEntity?.audioData || !candidateEntity?.audioData) {
      return null;
    }

    return manager.comparator.compare(
      targetEntity.audioData,
      candidateEntity.audioData,
      {
        relativeToSelf: get().relativeToSelf,
        weights: get().metricWeights,
        threshold: get().matchThreshold,
      }
    );
  },
}));