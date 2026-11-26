import React, { useEffect, useRef } from "react";
import styles from "./game-colors-on-grid.module.css";
import { useGameStore } from './store';

function formatCompactBigInt(value) {
  if (value < 1000n) return value.toString();
  const suffixes = ["", "K", "M", "B", "T", "Qa", "Qi"];
  let tier = 0;
  let scaled = value * 100n;
  while (scaled >= 100000n && tier < suffixes.length - 1) {
    scaled /= 1000n;
    tier++;
  }
  const num = Number(scaled) / 100;
  return `${num.toFixed(num >= 100 ? 0 : num >= 10 ? 1 : 2)}${suffixes[tier]}`;
}

export function GameColorsOnGrid() {
  const canvasRef = useRef(null);

  const totalSum = useGameStore((s) => s.totalSum);
  const totalCells = useGameStore((s) => s.totalCells);
  const logs = useGameStore((s) => s.logs);
  const zoom = useGameStore((s) => s.zoom);
  const navInput = useGameStore((s) => s.navInput);
  const navStatus = useGameStore((s) => s.navStatus);
  const isNavError = useGameStore((s) => s.isNavError);

  const initEngine = useGameStore((s) => s.initEngine);
  const destroyEngine = useGameStore((s) => s.destroyEngine);
  const setNavInput = useGameStore((s) => s.setNavInput);
  const centerGrid = useGameStore((s) => s.centerGrid);
  const navigateToTarget = useGameStore((s) => s.navigateToTarget);
  const resetGrid = useGameStore((s) => s.resetGrid);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    initEngine(canvas);
    return () => {
      destroyEngine();
    };
  }, [initEngine, destroyEngine]);

  const handleNavSubmit = (e) => {
    e.preventDefault();
    navigateToTarget(navInput);
  };

  return (
<div className={styles.gcgWrapper}>
      <canvas ref={canvasRef} className={styles.gcgCanvas} />

      {/* Top-Left Score HUD */}
      <aside
        className={`${styles.gcgPanel} ${styles.gcgScore}`}
        aria-label="Total Score"
      >
        <div className={styles.gcgScoreLabel}>
          <span>Total Hex Sum</span>
          <button
            type="button"
            className={styles.gcgResetBtn}
            onClick={resetGrid}
            title="Clear saved grid"
          >
            Reset
          </button>
        </div>
        <div className={styles.gcgScoreHex}>
          0x{totalSum.toString(16).toUpperCase()}
        </div>
        <div className={styles.gcgScoreMeta}>
          <span>≈ {formatCompactBigInt(totalSum)}</span>
          <span>
            {totalCells.toLocaleString()} {totalCells === 1 ? "cell" : "cells"}
          </span>
        </div>
      </aside>

      {/* Bottom-Left Manage Panel */}
      <aside
        className={`${styles.gcgPanel} ${styles.gcgManage}`}
        aria-label="Grid Controls"
      >
        <div className={styles.gcgManageHeader}>
          <span>Manage</span>
          <span
            className={`${styles.gcgManageStatus} ${
              isNavError ? styles.isError : ""
            }`}
          >
            {navStatus}
          </span>
        </div>

        <button type="button" className={styles.gcgBtn} onClick={centerGrid}>
          Center Grid (0, 0)
        </button>

        <form className={styles.gcgNavForm} onSubmit={handleNavSubmit}>
          <input
            type="text"
            className={styles.gcgNavInput}
            value={navInput}
            onChange={(e) => setNavInput(e.target.value)}
            placeholder="x,y or id:x,y"
            autoComplete="off"
            aria-label="Cell coordinate or ID"
          />
          <button type="submit" className={styles.gcgNavGo}>
            Go
          </button>
        </form>
      </aside>

      {/* Bottom-Right Square Event Log */}
      <aside
        className={`${styles.gcgPanel} ${styles.gcgLogs}`}
        aria-label="Generation Logs"
      >
        <div className={styles.gcgLogsHeader}>
          <span>Log</span>
          <span>zoom:{Math.round(zoom * 100)}%</span>
        </div>
        <div className={styles.gcgLogsList}>
          {logs.length === 0 ? (
            <div className={styles.gcgLogEmpty}>
              Click any cell to generate
            </div>
          ) : (
            logs.map((entry, idx) => (
              <div key={`${entry.id}-${idx}`} className={styles.gcgLogItem}>
                <span className={styles.gcgLogItemHex} style={{ color: entry.hex }}>{entry.hex}</span>
                <span>is generated at {entry.id}</span>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}