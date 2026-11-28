import { SoundComparatorEngine } from './SoundComparator';

export class AudioCapture {
  constructor({ defaultDurationMs = 4000 } = {}) {
    this.defaultDurationMs = defaultDurationMs;
    this.mediaStream = null;
    this.mediaRecorder = null;
    this.audioContext = null;
    this.analyser = null;
    this.timeDomainData = null;
    this.chunks = [];
    this.isRecording = false;
    this.startedAt = 0;
    this.durationMs = defaultDurationMs;
    this.timeoutId = null;
    this._resolveStop = null;
  }

  getElapsedRatio() {
    if (!this.isRecording || !this.durationMs) return 0;
    return Math.min(1, Math.max(0, (performance.now() - this.startedAt) / this.durationMs));
  }

  getLiveWaveform(bins = 48) {
    if (!this.isRecording || !this.analyser || !this.timeDomainData) {
      return new Array(bins).fill(0);
    }

    this.analyser.getByteTimeDomainData(this.timeDomainData);
    const step = Math.max(1, Math.floor(this.timeDomainData.length / bins));
    const result = [];

    for (let i = 0; i < bins; i++) {
      const idx = Math.min(this.timeDomainData.length - 1, i * step);
      // Normalize around center 128 to [0, 1]
      const amplitude = Math.abs(this.timeDomainData[idx] - 128) / 128;
      result.push(Math.min(1, amplitude * 2.2));
    }

    return result;
  }

  async start(durationMs = this.defaultDurationMs) {
    if (this.isRecording) {
      return this.stop();
    }

    this.durationMs = durationMs;
    this.chunks = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone API is not available in this browser.');
    }

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioCtx();
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;
    this.timeDomainData = new Uint8Array(this.analyser.fftSize);
    source.connect(this.analyser);

    const mimeType = this._pickSupportedMimeType();
    this.mediaRecorder = mimeType
      ? new MediaRecorder(this.mediaStream, { mimeType })
      : new MediaRecorder(this.mediaStream);

    this.isRecording = true;
    this.startedAt = performance.now();

    return new Promise((resolve, reject) => {
      this._resolveStop = resolve;

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.chunks.push(event.data);
        }
      };

      this.mediaRecorder.onerror = (event) => {
        this._cleanup();
        reject(event.error || new Error('MediaRecorder error occurred.'));
      };

      this.mediaRecorder.onstop = async () => {
        const recordedDurationMs = Math.round(performance.now() - this.startedAt);
        const finalMimeType = this.mediaRecorder?.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type: finalMimeType });
        this._cleanup();
        resolve({
          blob,
          mimeType: finalMimeType,
          durationMs: recordedDurationMs,
        });
      };

      this.mediaRecorder.start(100);

      this.timeoutId = window.setTimeout(() => {
        this.stop();
      }, this.durationMs);
    });
  }

  stop() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }

    if (this.mediaRecorder && this.isRecording && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else if (!this.isRecording && this._resolveStop) {
      const resolve = this._resolveStop;
      this._resolveStop = null;
      resolve(null);
    }
  }

  _pickSupportedMimeType() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
      return '';
    }
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
  }

  _cleanup() {
    this.isRecording = false;
    this._resolveStop = null;

    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    this.analyser = null;
    this.timeDomainData = null;
    this.mediaRecorder = null;
  }
}

export class SoundParser {
  constructor({ envelopeBins = 64, silenceThreshold = 0.02 } = {}) {
    this.envelopeBins = envelopeBins;
    this.silenceThreshold = silenceThreshold;
  }

  async parseBlob(blob) {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const offlineCtx = new AudioCtx();
    try {
      const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);
      return this.parseAudioBuffer(audioBuffer);
    } finally {
      offlineCtx.close().catch(() => {});
    }
  }

  parseAudioBuffer(audioBuffer) {
    const sampleRate = audioBuffer.sampleRate;
    const durationSec = Number(audioBuffer.duration.toFixed(3));
    const channelData = this._mixToMono(audioBuffer);
    const totalSamples = channelData.length;

    if (totalSamples === 0) {
      return {
        durationSec,
        sampleRate,
        rmsEnergy: 0,
        peakAmplitude: 0,
        dynamicRange: 0,
        activeSoundRatio: 0,
        zeroCrossingRate: 0,
        estimatedPitchHz: 0,
        transientCount: 0,
        bands: { low: 0, mid: 0, high: 0 },
        envelope: new Array(this.envelopeBins).fill(0),
        seed: '0x00000000',
      };
    }

    let sumSquares = 0;
    let peakAmplitude = 0;
    let minNonZeroPeak = 1;
    let activeSamples = 0;
    let zeroCrossings = 0;

    for (let i = 0; i < totalSamples; i++) {
      const sample = channelData[i];
      const abs = Math.abs(sample);

      sumSquares += sample * sample;
      if (abs > peakAmplitude) peakAmplitude = abs;
      if (abs > this.silenceThreshold && abs < minNonZeroPeak) {
        minNonZeroPeak = abs;
      }
      if (abs > this.silenceThreshold) {
        activeSamples++;
      }
      if (i > 0) {
        const prev = channelData[i - 1];
        if ((prev >= 0 && sample < 0) || (prev < 0 && sample >= 0)) {
          zeroCrossings++;
        }
      }
    }

    const rmsEnergy = Math.sqrt(sumSquares / totalSamples);
    const dynamicRange =
      peakAmplitude > 0
        ? Number(Math.max(0, peakAmplitude - (activeSamples > 0 ? minNonZeroPeak : 0)).toFixed(4))
        : 0;
    const activeSoundRatio = Number((activeSamples / totalSamples).toFixed(4));
    const zeroCrossingRate = Number((zeroCrossings / Math.max(1, totalSamples - 1)).toFixed(4));

    const envelope = this._computeEnvelope(channelData, this.envelopeBins);
    const transientCount = this._countTransients(envelope);
    const estimatedPitchHz = this._estimatePitchHz(channelData, sampleRate);
    const bands = this._computeEnergyBands(channelData, sampleRate);

    const parsed = {
      durationSec,
      sampleRate,
      rmsEnergy: Number(rmsEnergy.toFixed(4)),
      peakAmplitude: Number(peakAmplitude.toFixed(4)),
      dynamicRange,
      activeSoundRatio,
      zeroCrossingRate,
      estimatedPitchHz: Math.round(estimatedPitchHz),
      transientCount,
      bands,
      envelope,
    };

    parsed.seed = this._computeSeedHex(parsed);
    return parsed;
  }

  _mixToMono(audioBuffer) {
    const numChannels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    if (numChannels === 1) {
      return audioBuffer.getChannelData(0);
    }
    const mono = new Float32Array(length);
    for (let ch = 0; ch < numChannels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += data[i] / numChannels;
      }
    }
    return mono;
  }

  _computeEnvelope(samples, bins) {
    const envelope = [];
    const blockSize = Math.max(1, Math.floor(samples.length / bins));
    for (let b = 0; b < bins; b++) {
      const start = b * blockSize;
      const end = b === bins - 1 ? samples.length : Math.min(samples.length, start + blockSize);
      let maxVal = 0;
      for (let i = start; i < end; i++) {
        const abs = Math.abs(samples[i]);
        if (abs > maxVal) maxVal = abs;
      }
      envelope.push(Number(Math.min(1, maxVal).toFixed(3)));
    }
    return envelope;
  }

  _countTransients(envelope) {
    let bursts = 0;
    for (let i = 1; i < envelope.length; i++) {
      const jump = envelope[i] - envelope[i - 1];
      if (jump > 0.16 && envelope[i] > 0.12) {
        bursts++;
      }
    }
    return bursts;
  }

  _estimatePitchHz(samples, sampleRate) {
    const minFreq = 65;
    const maxFreq = 1000;
    const minLag = Math.floor(sampleRate / maxFreq);
    const maxLag = Math.min(samples.length - 1, Math.floor(sampleRate / minFreq));

    if (maxLag <= minLag) return 0;

    // Analyze center window for stability
    const windowSize = Math.min(samples.length, sampleRate);
    const startIdx = Math.max(0, Math.floor((samples.length - windowSize) / 2));
    const slice = samples.subarray(startIdx, startIdx + windowSize);

    let bestLag = -1;
    let bestCorrelation = 0;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let corr = 0;
      let normA = 0;
      let normB = 0;
      const limit = slice.length - lag;

      for (let i = 0; i < limit; i++) {
        const a = slice[i];
        const b = slice[i + lag];
        corr += a * b;
        normA += a * a;
        normB += b * b;
      }

      const denom = Math.sqrt(normA * normB);
      const normalizedCorr = denom > 0 ? corr / denom : 0;

      if (normalizedCorr > bestCorrelation) {
        bestCorrelation = normalizedCorr;
        bestLag = lag;
      }
    }

    if (bestLag <= 0 || bestCorrelation < 0.35) {
      return 0;
    }

    return sampleRate / bestLag;
  }

  _computeEnergyBands(samples, sampleRate) {
    // Time-domain 1st-order filter energy approximations for low (<300Hz), mid (300-2400Hz), high (>2400Hz)
    let lowEnergy = 0;
    let midEnergy = 0;
    let highEnergy = 0;

    const alphaLow = Math.min(1, (2 * Math.PI * 300) / sampleRate);
    const alphaHighCut = Math.min(1, (2 * Math.PI * 2400) / sampleRate);

    let lowState = 0;
    let highCutState = 0;

    const step = samples.length > 120000 ? Math.floor(samples.length / 120000) : 1;
    let count = 0;

    for (let i = 0; i < samples.length; i += step) {
      const x = samples[i];
      lowState = lowState + alphaLow * (x - lowState);
      highCutState = highCutState + alphaHighCut * (x - highCutState);

      const low = lowState;
      const mid = highCutState - lowState;
      const high = x - highCutState;

      lowEnergy += low * low;
      midEnergy += mid * mid;
      highEnergy += high * high;
      count++;
    }

    const total = Math.max(1e-9, lowEnergy + midEnergy + highEnergy);
    return {
      low: Number((lowEnergy / total).toFixed(3)),
      mid: Number((midEnergy / total).toFixed(3)),
      high: Number((highEnergy / total).toFixed(3)),
      sampledFrames: count,
    };
  }

  _computeSeedHex(parsed) {
    const signature = JSON.stringify({
      d: parsed.durationSec,
      r: parsed.rmsEnergy,
      p: parsed.peakAmplitude,
      z: parsed.zeroCrossingRate,
      hz: parsed.estimatedPitchHz,
      t: parsed.transientCount,
      b: [parsed.bands.low, parsed.bands.mid, parsed.bands.high],
      e: parsed.envelope.slice(0, 16),
    });

    let hash = 0x811c9dc5;
    for (let i = 0; i < signature.length; i++) {
      hash ^= signature.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }

    const unsigned = hash >>> 0;
    return `0x${unsigned.toString(16).padStart(8, '0')}`;
  }
}

export class MockSoundEntity {
  constructor({
    id,
    audioId,
    label,
    accentColor,
    createdAt,
    audioData,
  }) {
    this.id = id;
    this.audioId = audioId;
    this.label = label;
    this.accentColor = accentColor;
    this.createdAt = createdAt;
    this.audioData = audioData;
  }

  static fromAudio(audioId, audioData, index = 1) {
    const accents = ['#8b5cf6', '#06b6d4', '#ec4899'];
    const seedNum = parseInt((audioData?.seed || '0x0').replace(/^0x/, ''), 16) || index;
    const accentColor = accents[seedNum % accents.length];
    const id = `entity_${Date.now()}_${seedNum.toString(36)}`;

    return new MockSoundEntity({
      id,
      audioId,
      label: `Sound Specimen #${index}`,
      accentColor,
      createdAt: new Date().toISOString(),
      audioData,
    });
  }

  toData() {
    return {
      id: this.id,
      audioId: this.audioId,
      label: this.label,
      accentColor: this.accentColor,
      createdAt: this.createdAt,
      audioData: {
        ...this.audioData,
        bands: { ...this.audioData.bands },
        envelope: [...this.audioData.envelope],
      },
    };
  }

  static fromData(dto) {
    return new MockSoundEntity({
      id: dto.id,
      audioId: dto.audioId,
      label: dto.label,
      accentColor: dto.accentColor,
      createdAt: dto.createdAt,
      audioData: dto.audioData,
    });
  }
}

export class AudioBlobStorage {
  constructor({ dbName = 'sound_duel_proto_db', storeName = 'audio_blobs' } = {}) {
    this.dbName = dbName;
    this.storeName = storeName;
    this.dbPromise = null;
    this.memoryCache = new Map();
    this.activeUrls = new Set();
  }

  _openDB() {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not supported in this environment.'));
        return;
      }

      const request = indexedDB.open(this.dbName, 1);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'audioId' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
    });

    return this.dbPromise;
  }

  async saveBlob(audioId, blob, meta = {}) {
    this.memoryCache.set(audioId, blob);
    const db = await this._openDB();

    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const record = {
        audioId,
        blob,
        mimeType: blob.type || meta.mimeType || 'audio/webm',
        durationMs: meta.durationMs || 0,
        savedAt: Date.now(),
      };

      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error || new Error('Failed to save audio blob.'));
    });
  }

  async getBlob(audioId) {
    if (this.memoryCache.has(audioId)) {
      return this.memoryCache.get(audioId);
    }

    const db = await this._openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const req = store.get(audioId);

      req.onsuccess = () => {
        const blob = req.result?.blob || null;
        if (blob) {
          this.memoryCache.set(audioId, blob);
        }
        resolve(blob);
      };
      req.onerror = () => reject(req.error || new Error('Failed to read audio blob.'));
    });
  }

  async deleteBlob(audioId) {
    this.memoryCache.delete(audioId);
    const db = await this._openDB();

    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const req = store.delete(audioId);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('Failed to delete audio blob.'));
    });
  }

  async createReplayUrl(audioId) {
    const blob = await this.getBlob(audioId);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    this.activeUrls.add(url);
    return url;
  }

  revokeReplayUrl(url) {
    if (url && this.activeUrls.has(url)) {
      URL.revokeObjectURL(url);
      this.activeUrls.delete(url);
    }
  }
}

export class SoundStudioManager {
  constructor({
    storageKey = 'sound_mock_entities_dto_v1',
    defaultDurationMs = 4000,
  } = {}) {
    this.storageKey = storageKey;
    this.capture = new AudioCapture({ defaultDurationMs });
    this.parser = new SoundParser();
    this.blobStorage = new AudioBlobStorage();
    this.comparator = new SoundComparatorEngine()
    this.entities = [];
  }

  loadEntitiesFromLocalStorage() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) {
        this.entities = [];
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        this.entities = [];
        return [];
      }
      this.entities = parsed.map((dto) => MockSoundEntity.fromData(dto));
      return [...this.entities];
    } catch {
      this.entities = [];
      return [];
    }
  }

  saveEntitiesToLocalStorage() {
    const dtos = this.entities.map((entity) => entity.toData());
    localStorage.setItem(this.storageKey, JSON.stringify(dtos));
  }

  async startRecording(durationMs) {
    return this.capture.start(durationMs);
  }

  stopRecording() {
    this.capture.stop();
  }

  getElapsedRatio() {
    return this.capture.getElapsedRatio();
  }

  getLiveWaveform(bins = 48) {
    return this.capture.getLiveWaveform(bins);
  }

  async processRecordedClip(recordingResult) {
    if (!recordingResult || !recordingResult.blob || recordingResult.blob.size === 0) {
      throw new Error('No audio data captured.');
    }

    const audioId = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await this.blobStorage.saveBlob(audioId, recordingResult.blob, {
      mimeType: recordingResult.mimeType,
      durationMs: recordingResult.durationMs,
    });

    const parsedData = await this.parser.parseBlob(recordingResult.blob);
    const entity = MockSoundEntity.fromAudio(audioId, parsedData, this.entities.length + 1);

    this.entities = [entity, ...this.entities];
    this.saveEntitiesToLocalStorage();

    return entity;
  }

  async getReplayUrl(audioId) {
    return this.blobStorage.createReplayUrl(audioId);
  }

  releaseReplayUrl(url) {
    this.blobStorage.revokeReplayUrl(url);
  }

  async createEntityFromBlob(blob, meta = {}) {
    if (!blob || blob.size === 0) {
      throw new Error('Empty audio blob provided.');
    }

    const audioId = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await this.blobStorage.saveBlob(audioId, blob, {
      mimeType: blob.type || meta.mimeType || 'audio/webm',
      durationMs: meta.durationMs || 0,
    });

    const parsedData = await this.parser.parseBlob(blob);
    const labelPrefix = meta.labelPrefix || 'Sound Specimen';
    const entity = MockSoundEntity.fromAudio(audioId, parsedData, this.entities.length + 1);
    entity.label = `${labelPrefix} #${this.entities.length + 1}`;

    this.entities = [entity, ...this.entities];
    this.saveEntitiesToLocalStorage();

    return entity;
  }

  async deleteEntity(entityId) {
    const target = this.entities.find((e) => e.id === entityId);
    this.entities = this.entities.filter((e) => e.id !== entityId);
    this.saveEntitiesToLocalStorage();

    if (target?.audioId) {
      await this.blobStorage.deleteBlob(target.audioId);
    }
    return [...this.entities];
  }
}