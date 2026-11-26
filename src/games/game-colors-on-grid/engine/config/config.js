export const APP_CONFIG =  Object.freeze({
  storage: {
    key: "infinite_hex_grid_v1",
    maxLogEntries: 50,
  },
  grid: {
    chunkSize: 32,
    baseCellSize: 16,
    minZoom: 0.2,
    maxZoom: 3.5,
    zoomSensitivity: 0.0015,
    dragThresholdPx: 5,
    panAnimationDurationMs: 260,
  },
  visuals: {
    backgroundColor: "rgb(11, 13, 18)",
    idleDotRadiusRatio: 0.08,
    hoverDotRadiusRatio: 0.32,
    shapeScaleRatio: 0.62,
    idleDotColor: "rgba(255, 255,255, 0.08)",
    hoverDotColor: "rgba(255, 255,255, 0.1)",
    minZoomForIdleDots: 0.32,
  },
  shapes: [
    { id: 1, name: "circle" },
    { id: 2, name: "square" },
    { id: 3, name: "triangle" },
    { id: 4, name: "rhombus" },
    { id: 5, name: "hexagon" },
    { id: 6, name: "cross" },
  ],
});