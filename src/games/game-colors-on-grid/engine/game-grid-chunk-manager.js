import { APP_CONFIG } from "./config/config";

export class GameGridChunkManager {
  constructor(config = APP_CONFIG) {
    this.config = config;
    this.chunkSize = config.grid.chunkSize;
    this.cellsPerChunk = this.chunkSize * this.chunkSize;
    this.storageKey = config.storage.key;
    this.chunks = new Map();
    this.totalSum = 0n;
    this.totalCells = 0;
    this.logs = [];
  }

  static packCell(shapeId, colorInt) {
    return (((shapeId & 0xff) << 24) | (colorInt & 0xffffff)) >>> 0;
  }

  static unpackShape(packed) {
    return (packed >>> 24) & 0xff;
  }

  static unpackColor(packed) {
    return packed & 0xffffff;
  }

  static formatHex(colorInt) {
    return "#" + colorInt.toString(16).toUpperCase().padStart(6, "0");
  }

  static getCellId(gx, gy) {
    return `${gx},${gy}`;
  }

  static parseCellTarget(rawValue) {
    const cleaned = String(rawValue || "")
      .trim()
      .replace(/^(cell|id)\s*[:#]\s*/i, "")
      .replace(/[()[\]]/g, "");

    if (!cleaned) return null;

    const parts = cleaned.includes(",")
      ? cleaned.split(",")
      : cleaned.includes(":")
        ? cleaned.split(":")
        : cleaned.trim().split(/\s+/);

    if (parts.length !== 2) return null;

    const xStr = parts[0].trim();
    const yStr = parts[1].trim();
    if (!/^-?\d+$/.test(xStr) || !/^-?\d+$/.test(yStr)) return null;

    return { gx: Number(xStr), gy: Number(yStr) };
  }

  _getChunkCoords(gx, gy) {
    const cx = Math.floor(gx / this.chunkSize);
    const cy = Math.floor(gy / this.chunkSize);
    const lx = ((gx % this.chunkSize) + this.chunkSize) % this.chunkSize;
    const ly = ((gy % this.chunkSize) + this.chunkSize) % this.chunkSize;
    return { cx, cy, index: ly * this.chunkSize + lx, key: `${cx},${cy}` };
  }

  getCell(gx, gy) {
    const { key, index } = this._getChunkCoords(gx, gy);
    const chunk = this.chunks.get(key);
    return chunk ? chunk[index] : 0;
  }

  generateCell(gx, gy) {
    if (this.getCell(gx, gy) !== 0) return null;

    const randomColor = Math.floor(Math.random() * 0x1000000);
    const shapes = this.config.shapes;
    const randomShape = shapes[Math.floor(Math.random() * shapes.length)].id;

    const { key, index } = this._getChunkCoords(gx, gy);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = new Uint32Array(this.cellsPerChunk);
      this.chunks.set(key, chunk);
    }

    chunk[index] = GameGridChunkManager.packCell(randomShape, randomColor);
    this.totalSum += BigInt(randomColor);
    this.totalCells += 1;

    const hex = GameGridChunkManager.formatHex(randomColor);
    this.logs.unshift({
      hex,
      gx,
      gy,
      id: GameGridChunkManager.getCellId(gx, gy),
    });
    if (this.logs.length > this.config.storage.maxLogEntries) {
      this.logs.length = this.config.storage.maxLogEntries;
    }

    this.save();
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      totalSum: this.totalSum,
      totalCells: this.totalCells,
      logs: [...this.logs],
    };
  }

  save() {
    try {
      const serializedChunks = {};
      for (const [key, typedArray] of this.chunks.entries()) {
        const bytes = new Uint8Array(typedArray.buffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        serializedChunks[key] = btoa(binary);
      }

      const payload = {
        totalSum: this.totalSum.toString(),
        totalCells: this.totalCells,
        logs: this.logs,
        chunks: serializedChunks,
      };
      localStorage.setItem(this.storageKey, JSON.stringify(payload));
    } catch (err) {
      console.warn("Failed to persist grid state:", err);
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return this.getSnapshot();

      const payload = JSON.parse(raw);
      this.chunks.clear();
      this.totalSum = BigInt(payload.totalSum || "0");
      this.totalCells = Number(payload.totalCells || 0);
      this.logs = Array.isArray(payload.logs) ? payload.logs : [];

      if (payload.chunks) {
        for (const [key, b64] of Object.entries(payload.chunks)) {
          const binary = atob(b64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          this.chunks.set(key, new Uint32Array(bytes.buffer));
        }
      }
    } catch (err) {
      console.warn("Failed to load grid state:", err);
    }
    return this.getSnapshot();
  }

  clear() {
    this.chunks.clear();
    this.totalSum = 0n;
    this.totalCells = 0;
    this.logs = [];
    localStorage.removeItem(this.storageKey);
    return this.getSnapshot();
  }
}