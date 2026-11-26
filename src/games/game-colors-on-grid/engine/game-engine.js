import { APP_CONFIG } from "./config/config";
import { GameGridChunkManager } from "./game-grid-chunk-manager";

export class GameEngine {
  constructor(canvas, config = APP_CONFIG, chunkManager = new GameGridChunkManager(config), callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.config = config;
    this.chunkManager = chunkManager;
    this.callbacks = callbacks;

    this.camera = { x: 0, y: 0, zoom: 1 };
    this.viewport = { width: 0, height: 0, dpr: 1 };

    this.hoveredCell = null;
    this.isDragging = false;
    this.hasMovedBeyondThreshold = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.lastPointerPos = { x: 0, y: 0 };
    this.activePointers = new Map();
    this.lastPinchDist = null;
    this.panAnim = null;

    this.needsRender = true;
    this.rafId = null;

    this._bindEvents();
    this._handleResize();
    this.navigateToCell(0, 0, { smooth: false });
    this._startLoop();
  }

  navigateToCell(gx, gy, { smooth = true } = {}) {
    const cellSize = this.config.grid.baseCellSize * this.camera.zoom;
    const targetX = (gx + 0.5) * cellSize - this.viewport.width / 2;
    const targetY = (gy + 0.5) * cellSize - this.viewport.height / 2;

    if (!smooth) {
      this.panAnim = null;
      this.camera.x = targetX;
      this.camera.y = targetY;
      this.needsRender = true;
      return;
    }

    this.panAnim = {
      startX: this.camera.x,
      startY: this.camera.y,
      targetX,
      targetY,
      startTime: performance.now(),
      duration: this.config.grid.panAnimationDurationMs,
    };
    this.needsRender = true;
  }

  resetGrid() {
    const snapshot = this.chunkManager.clear();
    this.needsRender = true;
    this.callbacks.onStateChange?.(snapshot);
  }

  _stopPanAnimation() {
    this.panAnim = null;
  }

  _bindEvents() {
    this._onWheel = (e) => this._handleWheel(e);
    this._onPointerDown = (e) => this._handlePointerDown(e);
    this._onPointerMove = (e) => this._handlePointerMove(e);
    this._onPointerUp = (e) => this._handlePointerUp(e);
    this._onPointerLeave = () => {
      this.hoveredCell = null;
      this.canvas.classList.remove("isHoveringEmpty");
      this.needsRender = true;
    };

    this._bindResizeObserver();
    this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
    this.canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerUp);
    this.canvas.addEventListener("pointerleave", this._onPointerLeave);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    this._resizeObserver?.disconnect();
    if (this._onResize) {
      window.removeEventListener("resize", this._onResize);
    }
    this.canvas.removeEventListener("wheel", this._onWheel);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("pointercancel", this._onPointerUp);
    this.canvas.removeEventListener("pointerleave", this._onPointerLeave);
  }

  _bindResizeObserver() {
    const target = this.canvas.parentElement || this.canvas;

    if (typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver(() => {
        this._handleResize();
      });
      this._resizeObserver.observe(target);
    } else {
      this._onResize = () => this._handleResize();
      window.addEventListener("resize", this._onResize);
    }
  }

  _handleResize() {
    const target = this.canvas.parentElement || this.canvas;
    const rect = target.getBoundingClientRect();

    // Fallback to window only if detached or zero-sized on first tick
    const width = Math.max(1, Math.round(rect.width || target.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || target.clientHeight || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewport = { width, height, dpr };
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.needsRender = true;
  }

  _getCanvasLocalCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  screenToGrid(clientX, clientY) {
    const { x: localX, y: localY } = this._getCanvasLocalCoords(clientX, clientY);
    const cellSize = this.config.grid.baseCellSize * this.camera.zoom;
    return {
      gx: Math.floor((localX + this.camera.x) / cellSize),
      gy: Math.floor((localY + this.camera.y) / cellSize),
    };
  }

  _zoomAt(clientX, clientY, zoomFactor) {
    this._stopPanAnimation();
    const { minZoom, maxZoom } = this.config.grid;
    const oldZoom = this.camera.zoom;
    const newZoom = Math.min(maxZoom, Math.max(minZoom, oldZoom * zoomFactor));
    if (newZoom === oldZoom) return;

    const { x: localX, y: localY } = this._getCanvasLocalCoords(clientX, clientY);
    const worldX = (localX + this.camera.x) / oldZoom;
    const worldY = (localY + this.camera.y) / oldZoom;

    this.camera.zoom = newZoom;
    this.camera.x = worldX * newZoom - localX;
    this.camera.y = worldY * newZoom - localY;
    this.needsRender = true;
    this.callbacks.onZoomChange?.(newZoom);
  }

  _handleWheel(e) {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * this.config.grid.zoomSensitivity);
    this._zoomAt(e.clientX, e.clientY, factor);
    this._updateHover(e.clientX, e.clientY);
  }

  _handlePointerDown(e) {
    this._stopPanAnimation();
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 1) {
      this.isDragging = true;
      this.hasMovedBeyondThreshold = false;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
    } else if (this.activePointers.size === 2) {
      this.hasMovedBeyondThreshold = true;
      this.lastPinchDist = this._getPinchDistance();
    }
  }

  _handlePointerMove(e) {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.activePointers.size === 2) {
      const dist = this._getPinchDistance();
      if (this.lastPinchDist && dist > 0) {
        const pts = Array.from(this.activePointers.values());
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        this._zoomAt(midX, midY, dist / this.lastPinchDist);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (this.isDragging && this.activePointers.size === 1) {
      const dx = e.clientX - this.lastPointerPos.x;
      const dy = e.clientY - this.lastPointerPos.y;
      const totalDist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );

      if (totalDist > this.config.grid.dragThresholdPx) {
        this.hasMovedBeyondThreshold = true;
        this.canvas.classList.add("is-dragging");
      }

      if (this.hasMovedBeyondThreshold) {
        this.camera.x -= dx;
        this.camera.y -= dy;
        this.needsRender = true;
      }

      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      return;
    }

    if (!this.isDragging) {
      this._updateHover(e.clientX, e.clientY);
    }
  }

  _handlePointerUp(e) {
    const wasSinglePointer = this.activePointers.size === 1;
    this.activePointers.delete(e.pointerId);
    this.lastPinchDist = null;

    if (wasSinglePointer && this.isDragging) {
      if (!this.hasMovedBeyondThreshold) {
        this._handleCellClick(e.clientX, e.clientY);
      }
      this.isDragging = false;
      this.canvas.classList.remove("is-dragging");
      this._updateHover(e.clientX, e.clientY);
    }
  }

  _getPinchDistance() {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _updateHover(clientX, clientY) {
    const { gx, gy } = this.screenToGrid(clientX, clientY);
    const isEmpty = this.chunkManager.getCell(gx, gy) === 0;
    const nextHover = isEmpty ? { gx, gy } : null;

    this.canvas.classList.toggle("isHoveringEmpty", isEmpty);

    if (this.hoveredCell?.gx !== nextHover?.gx || this.hoveredCell?.gy !== nextHover?.gy) {
      this.hoveredCell = nextHover;
      this.needsRender = true;
    }
  }

  _handleCellClick(clientX, clientY) {
    const { gx, gy } = this.screenToGrid(clientX, clientY);
    const snapshot = this.chunkManager.generateCell(gx, gy);
    if (snapshot) {
      this.hoveredCell = null;
      this.canvas.classList.remove("isHoveringEmpty");
      this.needsRender = true;
      this.callbacks.onStateChange?.(snapshot);
    }
  }

  _stepPanAnimation(now) {
    if (!this.panAnim) return;
    const elapsed = now - this.panAnim.startTime;
    const t = Math.min(1, Math.max(0, elapsed / this.panAnim.duration));
    const eased = 1 - Math.pow(1 - t, 3);

    this.camera.x = this.panAnim.startX + (this.panAnim.targetX - this.panAnim.startX) * eased;
    this.camera.y = this.panAnim.startY + (this.panAnim.targetY - this.panAnim.startY) * eased;
    this.needsRender = true;

    if (t >= 1) {
      this.panAnim = null;
    }
  }

  _startLoop() {
    const tick = (now) => {
      this._stepPanAnimation(now);
      if (this.needsRender) {
        this.render();
        this.needsRender = false;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  render() {
    const { ctx, viewport, camera, config, chunkManager } = this;
    const { width, height, dpr } = viewport;

    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = config.visuals.backgroundColor;
    ctx.fillRect(0, 0, width, height);

    const cellSize = config.grid.baseCellSize * camera.zoom;
    const chunkSize = config.grid.chunkSize;
    const chunkPixelSize = cellSize * chunkSize;

    const minChunkX = Math.floor(camera.x / chunkPixelSize);
    const maxChunkX = Math.floor((camera.x + width) / chunkPixelSize);
    const minChunkY = Math.floor(camera.y / chunkPixelSize);
    const maxChunkY = Math.floor((camera.y + height) / chunkPixelSize);

    const showIdleDots = camera.zoom >= config.visuals.minZoomForIdleDots;
    const idleRadius = cellSize * config.visuals.idleDotRadiusRatio;
    const hoverRadius = cellSize * config.visuals.hoverDotRadiusRatio;
    const shapeRadius = (cellSize * config.visuals.shapeScaleRatio) / 2;

    if (showIdleDots) {
      ctx.fillStyle = config.visuals.idleDotColor;
      ctx.beginPath();

      for (let cy = minChunkY; cy <= maxChunkY; cy++) {
        for (let cx = minChunkX; cx <= maxChunkX; cx++) {
          const chunk = chunkManager.chunks.get(`${cx},${cy}`);
          const startGx = cx * chunkSize;
          const startGy = cy * chunkSize;

          for (let ly = 0; ly < chunkSize; ly++) {
            const gy = startGy + ly;
            const centerY = (gy + 0.5) * cellSize - camera.y;
            if (centerY < -cellSize || centerY > height + cellSize) continue;

            for (let lx = 0; lx < chunkSize; lx++) {
              const packed = chunk ? chunk[ly * chunkSize + lx] : 0;
              if (packed !== 0) continue;

              const gx = startGx + lx;
              if (this.hoveredCell && this.hoveredCell.gx === gx && this.hoveredCell.gy === gy) {
                continue;
              }

              const centerX = (gx + 0.5) * cellSize - camera.x;
              if (centerX < -cellSize || centerX > width + cellSize) continue;

              ctx.moveTo(centerX + idleRadius, centerY);
              ctx.arc(centerX, centerY, idleRadius, 0, Math.PI * 2);
            }
          }
        }
      }
      ctx.fill();
    }

    if (this.hoveredCell) {
      const hx = (this.hoveredCell.gx + 0.5) * cellSize - camera.x;
      const hy = (this.hoveredCell.gy + 0.5) * cellSize - camera.y;
      ctx.fillStyle = config.visuals.hoverDotColor;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(2.5, hoverRadius), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let cy = minChunkY; cy <= maxChunkY; cy++) {
      for (let cx = minChunkX; cx <= maxChunkX; cx++) {
        const chunk = chunkManager.chunks.get(`${cx},${cy}`);
        if (!chunk) continue;

        const startGx = cx * chunkSize;
        const startGy = cy * chunkSize;

        for (let ly = 0; ly < chunkSize; ly++) {
          const gy = startGy + ly;
          const centerY = (gy + 0.5) * cellSize - camera.y;
          if (centerY < -cellSize || centerY > height + cellSize) continue;

          for (let lx = 0; lx < chunkSize; lx++) {
            const packed = chunk[ly * chunkSize + lx];
            if (packed === 0) continue;

            const gx = startGx + lx;
            const centerX = (gx + 0.5) * cellSize - camera.x;
            if (centerX < -cellSize || centerX > width + cellSize) continue;

            const shapeId = GameGridChunkManager.unpackShape(packed);
            const colorInt = GameGridChunkManager.unpackColor(packed);
            ctx.fillStyle = GameGridChunkManager.formatHex(colorInt);
            this._drawShape(ctx, shapeId, centerX, centerY, shapeRadius);
          }
        }
      }
    }

    ctx.restore();
  }

  _drawShape(ctx, shapeId, cx, cy, r) {
    ctx.beginPath();
    switch (shapeId) {
      case 1:
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        break;
      case 2:
        ctx.rect(cx - r * 0.88, cy - r * 0.88, r * 1.76, r * 1.76);
        break;
      case 3:
        for (let i = 0; i < 3; i++) {
          const angle = (i * 2 * Math.PI) / 3 - Math.PI / 2;
          const x = cx + r * 1.08 * Math.cos(angle);
          const y = cy + r * 1.08 * Math.sin(angle);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;
      case 4:
        ctx.moveTo(cx, cy - r * 1.1);
        ctx.lineTo(cx + r * 0.85, cy);
        ctx.lineTo(cx, cy + r * 1.1);
        ctx.lineTo(cx - r * 0.85, cy);
        ctx.closePath();
        break;
      case 5:
        for (let i = 0; i < 6; i++) {
          const angle = (i * Math.PI) / 3 - Math.PI / 6;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;
      case 6:
      default: {
        const arm = r * 0.36;
        ctx.moveTo(cx - arm, cy - r);
        ctx.lineTo(cx + arm, cy - r);
        ctx.lineTo(cx + arm, cy - arm);
        ctx.lineTo(cx + r, cy - arm);
        ctx.lineTo(cx + r, cy + arm);
        ctx.lineTo(cx + arm, cy + arm);
        ctx.lineTo(cx + arm, cy + r);
        ctx.lineTo(cx - arm, cy + r);
        ctx.lineTo(cx - arm, cy + arm);
        ctx.lineTo(cx - r, cy + arm);
        ctx.lineTo(cx - r, cy - arm);
        ctx.lineTo(cx - arm, cy - arm);
        ctx.closePath();
        break;
      }
    }
    ctx.fill();
  }
}