import { create } from "zustand";
import { APP_CONFIG } from '../engine/config/config';
import { GameEngine } from '../engine/game-engine';
import { GameGridChunkManager } from '../engine/game-grid-chunk-manager';

export const useGameStore = create((set, get) => ({
  engine: null,
  totalSum: 0n,
  totalCells: 0,
  logs: [],
  zoom: 1,
  navInput: "",
  navStatus: "",
  isNavError: false,

  initEngine: (canvas) => {
    const existing = get().engine;
    if (existing) {
      existing.destroy();
    }

    const chunkManager = new GameGridChunkManager(APP_CONFIG);
    const initialSnapshot = chunkManager.load();

    const engine = new GameEngine(canvas, APP_CONFIG, chunkManager, {
      onStateChange: (snapshot) => {
        set({
          totalSum: snapshot.totalSum,
          totalCells: snapshot.totalCells,
          logs: snapshot.logs,
        });
      },
      onZoomChange: (zoom) => {
        set({ zoom });
      },
    });

    set({
      engine,
      totalSum: initialSnapshot.totalSum,
      totalCells: initialSnapshot.totalCells,
      logs: initialSnapshot.logs,
      zoom: engine.camera.zoom,
    });

    return engine;
  },

  destroyEngine: () => {
    const { engine } = get();
    if (engine) {
      engine.destroy();
      set({ engine: null });
    }
  },

  setNavInput: (navInput) => set({ navInput }),

  centerGrid: () => {
    const { engine } = get();
    if (!engine) return;
    engine.navigateToCell(0, 0, { smooth: true });
    set({ navStatus: "→ (0, 0)", isNavError: false });
  },

  navigateToTarget: (rawValue) => {
    const { engine, navInput } = get();
    if (!engine) return;

    const query = rawValue !== undefined ? rawValue : navInput;
    const target = GameGridChunkManager.parseCellTarget(query);
    if (!target) {
      set({ navStatus: "Use x,y (e.g. 10,-3)", isNavError: true });
      return;
    }

    engine.navigateToCell(target.gx, target.gy, { smooth: true });
    set({ navStatus: `→ (${target.gx}, ${target.gy})`, isNavError: false });
  },

  resetGrid: () => {
    const { engine } = get();
    if (!engine) return;
    engine.resetGrid();
    set({ navStatus: "", isNavError: false });
  },
}));