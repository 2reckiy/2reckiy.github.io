// 

// export class SoundComparatorEngine {
//   constructor(weights = null) {
//     // Tuned so envelope shape, rhythm/activity, transients, pitch & timbre matter more than raw mic gain
//     this.defaultWeights = {
//       envelope: 26,
//       activeSoundRatio: 14,
//       transientCount: 12,
//       estimatedPitchHz: 12,
//       zeroCrossingRate: 12,
//       bands: 10,
//       rmsEnergy: 6,
//       peakAmplitude: 5,
//       dynamicRange: 3,
//     };
//     this.weights = { ...this.defaultWeights, ...(weights || {}) };
//   }

//   _trimAndResampleEnvelope(env, targetLen = 32, threshold = 0.04) {
//     if (!Array.isArray(env) || env.length === 0) {
//       return new Array(targetLen).fill(0);
//     }

//     const clean = env.map((v) => Number(v) || 0);
//     let start = 0;
//     let end = clean.length - 1;

//     while (start < clean.length && clean[start] < threshold) start++;
//     while (end > start && clean[end] < threshold) end--;

//     const activeSlice = start <= end ? clean.slice(start, end + 1) : clean;
//     const maxVal = Math.max(...activeSlice, 1e-6);

//     // Normalize active contour to its own peak so timing/offset and mic gain don't penalize repeats
//     const normalizedSlice = activeSlice.map((v) => v / maxVal);

//     const resampled = [];
//     for (let i = 0; i < targetLen; i++) {
//       const pos = (i / Math.max(1, targetLen - 1)) * (normalizedSlice.length - 1);
//       const idx0 = Math.floor(pos);
//       const idx1 = Math.min(normalizedSlice.length - 1, idx0 + 1);
//       const frac = pos - idx0;
//       resampled.push(normalizedSlice[idx0] * (1 - frac) + normalizedSlice[idx1] * frac);
//     }

//     return resampled;
//   }

//   normalizeProfile(audioData, relativeToSelf = false) {
//     if (!audioData) return null;

//     const env = Array.isArray(audioData.envelope) && audioData.envelope.length > 0
//       ? audioData.envelope.map((v) => Number(v) || 0)
//       : [0];

//     const bands = audioData.bands || { low: 0, mid: 0, high: 0 };
//     const bandSum = Math.max(1e-6, (bands.low || 0) + (bands.mid || 0) + (bands.high || 0));
//     const normBands = {
//       low: (bands.low || 0) / bandSum,
//       mid: (bands.mid || 0) / bandSum,
//       high: (bands.high || 0) / bandSum,
//     };

//     const pitchNorm =
//       audioData.estimatedPitchHz > 0
//         ? Math.min(1, Math.max(0, (audioData.estimatedPitchHz - 65) / (1000 - 65)))
//         : 0;

//     // 2-3 words / short sounds typically have ~1-8 transients
//     const transientsNorm = Math.min(1, Math.max(0, (audioData.transientCount || 0) / 8));
//     const zcrNorm = Math.min(1, Math.max(0, (audioData.zeroCrossingRate || 0) / 0.25));

//     const baseVector = {
//       rmsEnergy: Math.min(1, Math.max(0, (audioData.rmsEnergy || 0) / 0.5)),
//       peakAmplitude: Math.min(1, Math.max(0, audioData.peakAmplitude || 0)),
//       dynamicRange: Math.min(1, Math.max(0, audioData.dynamicRange || 0)),
//       activeSoundRatio: Math.min(1, Math.max(0, audioData.activeSoundRatio || 0)),
//       zeroCrossingRate: zcrNorm,
//       estimatedPitchHz: pitchNorm,
//       transientCount: transientsNorm,
//       bands: normBands,
//       envelope: this._trimAndResampleEnvelope(env, 32, 0.04),
//     };

//     if (!relativeToSelf) {
//       return { ...baseVector, relativeMode: false };
//     }

//     // Contrast-focused profile (emphasizes sharpness & spikiness over steady volume)
//     const envMean = env.reduce((a, b) => a + b, 0) / env.length;
//     const envMax = Math.max(...env, 1e-6);
//     const spikiness = Math.min(1, Math.max(0, (envMax - envMean) / envMax));

//     return {
//       ...baseVector,
//       rmsEnergy: Math.min(1, baseVector.rmsEnergy * 0.7 + spikiness * 0.3),
//       peakAmplitude: Math.min(1, baseVector.peakAmplitude * 0.6 + spikiness * 0.4),
//       dynamicRange: Math.min(1, baseVector.dynamicRange * 0.5 + spikiness * 0.5),
//       transientCount: Math.min(1, transientsNorm * 0.75 + spikiness * 0.25),
//       relativeMode: true,
//     };
//   }

//   _metricSimilarity(a, b, sensitivity = 1.6, power = 1.45) {
//     const diff = Math.min(1, Math.abs((a || 0) - (b || 0)) * sensitivity);
//     return Math.max(0, Math.min(1, 1 - Math.pow(diff, power)));
//   }

//   _bandsSimilarity(bA, bB) {
//     const dLow = Math.abs((bA?.low || 0) - (bB?.low || 0));
//     const dMid = Math.abs((bA?.mid || 0) - (bB?.mid || 0));
//     const dHigh = Math.abs((bA?.high || 0) - (bB?.high || 0));
//     const avgDiff = ((dLow + dMid + dHigh) / 3) * 2.2;
//     return Math.max(0, Math.min(1, 1 - Math.pow(Math.min(1, avgDiff), 1.4)));
//   }

//   _envelopeSimilarity(envA, envB) {
//     const len = Math.max(envA.length, envB.length);
//     if (len === 0) return 1;

//     let sumAbsDiff = 0;
//     for (let i = 0; i < len; i++) {
//       const a = envA[Math.min(envA.length - 1, i)] || 0;
//       const b = envB[Math.min(envB.length - 1, i)] || 0;
//       sumAbsDiff += Math.abs(a - b);
//     }

//     const mae = Math.min(1, (sumAbsDiff / len) * 1.8);
//     return Math.max(0, Math.min(1, 1 - Math.pow(mae, 1.4)));
//   }

//   compare(targetAudioData, candidateAudioData, options = {}) {
//     const relativeToSelf = Boolean(options.relativeToSelf);
//     const weights = { ...this.weights, ...(options.weights || {}) };
//     const threshold = Number(options.threshold ?? 70);

//     const targetNorm = this.normalizeProfile(targetAudioData, relativeToSelf);
//     const candidateNorm = this.normalizeProfile(candidateAudioData, relativeToSelf);

//     const breakdown = [
//       {
//         key: 'envelope',
//         label: 'Envelope Shape',
//         targetRaw: `${targetNorm?.envelope?.length ?? 0} trimmed bins`,
//         candidateRaw: `${candidateNorm?.envelope?.length ?? 0} trimmed bins`,
//         similarity: this._envelopeSimilarity(targetNorm?.envelope || [], candidateNorm?.envelope || []),
//         weight: Number(weights.envelope) || 0,
//       },
//       {
//         key: 'activeSoundRatio',
//         label: 'Active Ratio',
//         targetRaw: targetAudioData?.activeSoundRatio ?? 0,
//         candidateRaw: candidateAudioData?.activeSoundRatio ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.activeSoundRatio, candidateNorm?.activeSoundRatio, 1.5, 1.4),
//         weight: Number(weights.activeSoundRatio) || 0,
//       },
//       {
//         key: 'transientCount',
//         label: 'Transients',
//         targetRaw: targetAudioData?.transientCount ?? 0,
//         candidateRaw: candidateAudioData?.transientCount ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.transientCount, candidateNorm?.transientCount, 1.7, 1.4),
//         weight: Number(weights.transientCount) || 0,
//       },
//       {
//         key: 'estimatedPitchHz',
//         label: 'Est. Pitch (Hz)',
//         targetRaw: `${targetAudioData?.estimatedPitchHz ?? 0} Hz`,
//         candidateRaw: `${candidateAudioData?.estimatedPitchHz ?? 0} Hz`,
//         similarity: this._metricSimilarity(targetNorm?.estimatedPitchHz, candidateNorm?.estimatedPitchHz, 1.8, 1.4),
//         weight: Number(weights.estimatedPitchHz) || 0,
//       },
//       {
//         key: 'zeroCrossingRate',
//         label: 'ZCR',
//         targetRaw: targetAudioData?.zeroCrossingRate ?? 0,
//         candidateRaw: candidateAudioData?.zeroCrossingRate ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.zeroCrossingRate, candidateNorm?.zeroCrossingRate, 1.7, 1.4),
//         weight: Number(weights.zeroCrossingRate) || 0,
//       },
//       {
//         key: 'bands',
//         label: 'Bands (L/M/H)',
//         targetRaw: `${targetAudioData?.bands?.low ?? 0}/${targetAudioData?.bands?.mid ?? 0}/${targetAudioData?.bands?.high ?? 0}`,
//         candidateRaw: `${candidateAudioData?.bands?.low ?? 0}/${candidateAudioData?.bands?.mid ?? 0}/${candidateAudioData?.bands?.high ?? 0}`,
//         similarity: this._bandsSimilarity(targetNorm?.bands, candidateNorm?.bands),
//         weight: Number(weights.bands) || 0,
//       },
//       {
//         key: 'rmsEnergy',
//         label: 'RMS Energy',
//         targetRaw: targetAudioData?.rmsEnergy ?? 0,
//         candidateRaw: candidateAudioData?.rmsEnergy ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.rmsEnergy, candidateNorm?.rmsEnergy, 1.4, 1.4),
//         weight: Number(weights.rmsEnergy) || 0,
//       },
//       {
//         key: 'peakAmplitude',
//         label: 'Peak',
//         targetRaw: targetAudioData?.peakAmplitude ?? 0,
//         candidateRaw: candidateAudioData?.peakAmplitude ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.peakAmplitude, candidateNorm?.peakAmplitude, 1.4, 1.4),
//         weight: Number(weights.peakAmplitude) || 0,
//       },
//       {
//         key: 'dynamicRange',
//         label: 'Dynamic Range',
//         targetRaw: targetAudioData?.dynamicRange ?? 0,
//         candidateRaw: candidateAudioData?.dynamicRange ?? 0,
//         similarity: this._metricSimilarity(targetNorm?.dynamicRange, candidateNorm?.dynamicRange, 1.4, 1.4),
//         weight: Number(weights.dynamicRange) || 0,
//       },
//     ];

//     const totalWeight = breakdown.reduce((sum, item) => sum + item.weight, 0);
//     let weightedSum = 0;
//     for (const item of breakdown) {
//       weightedSum += item.similarity * item.weight;
//     }

//     const score =
//       totalWeight > 0 ? Number(((weightedSum / totalWeight) * 100).toFixed(1)) : 0;

//     return {
//       score,
//       isMatch: score >= threshold,
//       threshold,
//       relativeToSelf,
//       targetEnvelope: targetNorm?.envelope || [],
//       candidateEnvelope: candidateNorm?.envelope || [],
//       breakdown: breakdown.map((item) => ({
//         ...item,
//         similarityPct: Math.round(item.similarity * 100),
//       })),
//     };
//   }
// }

export class SoundComparatorEngine {
  constructor(weights = null) {
    this.defaultWeights = {
      envelope: 20,
      modulation: 16,
      sliceProgression: 14,
      transientCount: 12,
      activeSoundRatio: 10,
      estimatedPitchHz: 8,
      zeroCrossingRate: 8,
      bands: 6,
      rmsEnergy: 3,
      peakAmplitude: 2,
      dynamicRange: 1,
    };
    this.weights = { ...this.defaultWeights, ...(weights || {}) };
  }

  _trimAndResampleEnvelope(env, targetLen = 32, threshold = 0.04) {
    if (!Array.isArray(env) || env.length === 0) {
      return new Array(targetLen).fill(0);
    }

    const clean = env.map((v) => Number(v) || 0);
    let start = 0;
    let end = clean.length - 1;

    while (start < clean.length && clean[start] < threshold) start++;
    while (end > start && clean[end] < threshold) end--;

    const activeSlice = start <= end ? clean.slice(start, end + 1) : clean;
    const maxVal = Math.max(...activeSlice, 1e-6);
    const normalizedSlice = activeSlice.map((v) => v / maxVal);

    const resampled = [];
    for (let i = 0; i < targetLen; i++) {
      const pos = (i / Math.max(1, targetLen - 1)) * (normalizedSlice.length - 1);
      const idx0 = Math.floor(pos);
      const idx1 = Math.min(normalizedSlice.length - 1, idx0 + 1);
      const frac = pos - idx0;
      resampled.push(normalizedSlice[idx0] * (1 - frac) + normalizedSlice[idx1] * frac);
    }

    return resampled;
  }

  _computeModulation(trimmedEnv) {
    if (!Array.isArray(trimmedEnv) || trimmedEnv.length < 2) return 0;

    let totalStepDelta = 0;
    let signFlips = 0;
    let prevSlope = 0;

    for (let i = 1; i < trimmedEnv.length; i++) {
      const delta = trimmedEnv[i] - trimmedEnv[i - 1];
      totalStepDelta += Math.abs(delta);

      if (Math.abs(delta) > 0.03) {
        const slope = Math.sign(delta);
        if (prevSlope !== 0 && slope !== prevSlope) {
          signFlips++;
        }
        prevSlope = slope;
      }
    }

    const meanStepDelta = totalStepDelta / (trimmedEnv.length - 1);
    const flipRate = signFlips / Math.max(1, trimmedEnv.length - 2);

    // Combine step-to-step amplitude jumps and direction reversals into [0, 1]
    return Math.min(1, meanStepDelta * 3.2 + flipRate * 0.65);
  }

  _computeSliceProgression(trimmedEnv, slices = 6) {
    if (!Array.isArray(trimmedEnv) || trimmedEnv.length === 0) {
      return new Array(slices).fill(0);
    }

    const chunkSize = Math.max(1, Math.floor(trimmedEnv.length / slices));
    const result = [];

    for (let s = 0; s < slices; s++) {
      const start = s * chunkSize;
      const end = s === slices - 1 ? trimmedEnv.length : Math.min(trimmedEnv.length, start + chunkSize);
      const chunk = trimmedEnv.slice(start, end);
      const avg = chunk.length > 0 ? chunk.reduce((a, b) => a + b, 0) / chunk.length : 0;
      result.push(avg);
    }

    return result;
  }

  normalizeProfile(audioData, relativeToSelf = false) {
    if (!audioData) return null;

    const env =
      Array.isArray(audioData.envelope) && audioData.envelope.length > 0
        ? audioData.envelope.map((v) => Number(v) || 0)
        : [0];

    const trimmedEnvelope = this._trimAndResampleEnvelope(env, 32, 0.04);
    const modulation = this._computeModulation(trimmedEnvelope);
    const sliceProgression = this._computeSliceProgression(trimmedEnvelope, 6);

    const bands = audioData.bands || { low: 0, mid: 0, high: 0 };
    const bandSum = Math.max(1e-6, (bands.low || 0) + (bands.mid || 0) + (bands.high || 0));
    const normBands = {
      low: (bands.low || 0) / bandSum,
      mid: (bands.mid || 0) / bandSum,
      high: (bands.high || 0) / bandSum,
    };

    const pitchNorm =
      audioData.estimatedPitchHz > 0
        ? Math.min(1, Math.max(0, (audioData.estimatedPitchHz - 65) / (1000 - 65)))
        : 0;

    const transientsNorm = Math.min(1, Math.max(0, (audioData.transientCount || 0) / 8));
    const zcrNorm = Math.min(1, Math.max(0, (audioData.zeroCrossingRate || 0) / 0.25));

    const baseVector = {
      rmsEnergy: Math.min(1, Math.max(0, (audioData.rmsEnergy || 0) / 0.5)),
      peakAmplitude: Math.min(1, Math.max(0, audioData.peakAmplitude || 0)),
      dynamicRange: Math.min(1, Math.max(0, audioData.dynamicRange || 0)),
      activeSoundRatio: Math.min(1, Math.max(0, audioData.activeSoundRatio || 0)),
      zeroCrossingRate: zcrNorm,
      estimatedPitchHz: pitchNorm,
      transientCount: transientsNorm,
      modulation,
      sliceProgression,
      bands: normBands,
      envelope: trimmedEnvelope,
    };

    if (!relativeToSelf) {
      return { ...baseVector, relativeMode: false };
    }

    const envMean = env.reduce((a, b) => a + b, 0) / env.length;
    const envMax = Math.max(...env, 1e-6);
    const spikiness = Math.min(1, Math.max(0, (envMax - envMean) / envMax));

    return {
      ...baseVector,
      modulation: Math.min(1, modulation * 0.8 + spikiness * 0.2),
      transientCount: Math.min(1, transientsNorm * 0.75 + spikiness * 0.25),
      rmsEnergy: Math.min(1, baseVector.rmsEnergy * 0.7 + spikiness * 0.3),
      peakAmplitude: Math.min(1, baseVector.peakAmplitude * 0.6 + spikiness * 0.4),
      dynamicRange: Math.min(1, baseVector.dynamicRange * 0.5 + spikiness * 0.5),
      relativeMode: true,
    };
  }

  _metricSimilarity(a, b, sensitivity = 1.8, power = 1.45) {
    const diff = Math.min(1, Math.abs((a || 0) - (b || 0)) * sensitivity);
    return Math.max(0, Math.min(1, 1 - Math.pow(diff, power)));
  }

  _bandsSimilarity(bA, bB) {
    const dLow = Math.abs((bA?.low || 0) - (bB?.low || 0));
    const dMid = Math.abs((bA?.mid || 0) - (bB?.mid || 0));
    const dHigh = Math.abs((bA?.high || 0) - (bB?.high || 0));
    const avgDiff = ((dLow + dMid + dHigh) / 3) * 2.2;
    return Math.max(0, Math.min(1, 1 - Math.pow(Math.min(1, avgDiff), 1.4)));
  }

  _envelopeSimilarity(envA, envB) {
    const len = Math.max(envA.length, envB.length);
    if (len === 0) return 1;

    let sumAbsDiff = 0;
    for (let i = 0; i < len; i++) {
      const a = envA[Math.min(envA.length - 1, i)] || 0;
      const b = envB[Math.min(envB.length - 1, i)] || 0;
      sumAbsDiff += Math.abs(a - b);
    }

    const mae = Math.min(1, (sumAbsDiff / len) * 2.1);
    return Math.max(0, Math.min(1, 1 - Math.pow(mae, 1.4)));
  }

  _sliceProgressionSimilarity(slicesA, slicesB) {
    const len = Math.max(slicesA.length, slicesB.length);
    if (len === 0) return 1;

    let sumAbsDiff = 0;
    for (let i = 0; i < len; i++) {
      const a = slicesA[Math.min(slicesA.length - 1, i)] || 0;
      const b = slicesB[Math.min(slicesB.length - 1, i)] || 0;
      sumAbsDiff += Math.abs(a - b);
    }

    const mae = Math.min(1, (sumAbsDiff / len) * 2.3);
    return Math.max(0, Math.min(1, 1 - Math.pow(mae, 1.4)));
  }

  compare(targetAudioData, candidateAudioData, options = {}) {
    const relativeToSelf = Boolean(options.relativeToSelf);
    const weights = { ...this.weights, ...(options.weights || {}) };
    const threshold = Number(options.threshold ?? 70);

    const targetNorm = this.normalizeProfile(targetAudioData, relativeToSelf);
    const candidateNorm = this.normalizeProfile(candidateAudioData, relativeToSelf);

    const breakdown = [
      {
        key: 'envelope',
        label: 'Envelope Shape',
        targetRaw: `${targetNorm?.envelope?.length ?? 0} bins`,
        candidateRaw: `${candidateNorm?.envelope?.length ?? 0} bins`,
        similarity: this._envelopeSimilarity(targetNorm?.envelope || [], candidateNorm?.envelope || []),
        weight: Number(weights.envelope) || 0,
      },
      {
        key: 'modulation',
        label: 'Modulation / Pulse',
        targetRaw: (targetNorm?.modulation ?? 0).toFixed(2),
        candidateRaw: (candidateNorm?.modulation ?? 0).toFixed(2),
        similarity: this._metricSimilarity(targetNorm?.modulation, candidateNorm?.modulation, 2.2, 1.4),
        weight: Number(weights.modulation) || 0,
      },
      {
        key: 'sliceProgression',
        label: '6-Slice Progression',
        targetRaw: (targetNorm?.sliceProgression || []).map((v) => v.toFixed(1)).join('|'),
        candidateRaw: (candidateNorm?.sliceProgression || []).map((v) => v.toFixed(1)).join('|'),
        similarity: this._sliceProgressionSimilarity(
          targetNorm?.sliceProgression || [],
          candidateNorm?.sliceProgression || []
        ),
        weight: Number(weights.sliceProgression) || 0,
      },
      {
        key: 'transientCount',
        label: 'Transients',
        targetRaw: targetAudioData?.transientCount ?? 0,
        candidateRaw: candidateAudioData?.transientCount ?? 0,
        similarity: this._metricSimilarity(targetNorm?.transientCount, candidateNorm?.transientCount, 1.9, 1.4),
        weight: Number(weights.transientCount) || 0,
      },
      {
        key: 'activeSoundRatio',
        label: 'Active Ratio',
        targetRaw: targetAudioData?.activeSoundRatio ?? 0,
        candidateRaw: candidateAudioData?.activeSoundRatio ?? 0,
        similarity: this._metricSimilarity(targetNorm?.activeSoundRatio, candidateNorm?.activeSoundRatio, 1.6, 1.4),
        weight: Number(weights.activeSoundRatio) || 0,
      },
      {
        key: 'estimatedPitchHz',
        label: 'Est. Pitch (Hz)',
        targetRaw: `${targetAudioData?.estimatedPitchHz ?? 0} Hz`,
        candidateRaw: `${candidateAudioData?.estimatedPitchHz ?? 0} Hz`,
        similarity: this._metricSimilarity(targetNorm?.estimatedPitchHz, candidateNorm?.estimatedPitchHz, 1.8, 1.4),
        weight: Number(weights.estimatedPitchHz) || 0,
      },
      {
        key: 'zeroCrossingRate',
        label: 'ZCR',
        targetRaw: targetAudioData?.zeroCrossingRate ?? 0,
        candidateRaw: candidateAudioData?.zeroCrossingRate ?? 0,
        similarity: this._metricSimilarity(targetNorm?.zeroCrossingRate, candidateNorm?.zeroCrossingRate, 1.7, 1.4),
        weight: Number(weights.zeroCrossingRate) || 0,
      },
      {
        key: 'bands',
        label: 'Bands (L/M/H)',
        targetRaw: `${targetAudioData?.bands?.low ?? 0}/${targetAudioData?.bands?.mid ?? 0}/${targetAudioData?.bands?.high ?? 0}`,
        candidateRaw: `${candidateAudioData?.bands?.low ?? 0}/${candidateAudioData?.bands?.mid ?? 0}/${candidateAudioData?.bands?.high ?? 0}`,
        similarity: this._bandsSimilarity(targetNorm?.bands, candidateNorm?.bands),
        weight: Number(weights.bands) || 0,
      },
      {
        key: 'rmsEnergy',
        label: 'RMS Energy',
        targetRaw: targetAudioData?.rmsEnergy ?? 0,
        candidateRaw: candidateAudioData?.rmsEnergy ?? 0,
        similarity: this._metricSimilarity(targetNorm?.rmsEnergy, candidateNorm?.rmsEnergy, 1.5, 1.4),
        weight: Number(weights.rmsEnergy) || 0,
      },
      {
        key: 'peakAmplitude',
        label: 'Peak',
        targetRaw: targetAudioData?.peakAmplitude ?? 0,
        candidateRaw: candidateAudioData?.peakAmplitude ?? 0,
        similarity: this._metricSimilarity(targetNorm?.peakAmplitude, candidateNorm?.peakAmplitude, 1.5, 1.4),
        weight: Number(weights.peakAmplitude) || 0,
      },
      {
        key: 'dynamicRange',
        label: 'Dynamic Range',
        targetRaw: targetAudioData?.dynamicRange ?? 0,
        candidateRaw: candidateAudioData?.dynamicRange ?? 0,
        similarity: this._metricSimilarity(targetNorm?.dynamicRange, candidateNorm?.dynamicRange, 1.5, 1.4),
        weight: Number(weights.dynamicRange) || 0,
      },
    ];

    const totalWeight = breakdown.reduce((sum, item) => sum + item.weight, 0);
    let weightedSum = 0;
    for (const item of breakdown) {
      weightedSum += item.similarity * item.weight;
    }

    const score =
      totalWeight > 0 ? Number(((weightedSum / totalWeight) * 100).toFixed(1)) : 0;

    return {
      score,
      isMatch: score >= threshold,
      threshold,
      relativeToSelf,
      targetEnvelope: targetNorm?.envelope || [],
      candidateEnvelope: candidateNorm?.envelope || [],
      breakdown: breakdown.map((item) => ({
        ...item,
        similarityPct: Math.round(item.similarity * 100),
      })),
    };
  }
}