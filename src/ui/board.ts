import { computeLayout, fromPixels, toFrameUnits, toPixels, type Layout } from '../core/layout';
import type { PathCommand, PieceShape } from '../core/shape';
import { cellSourceRect } from '../core/slicing';
import type { GameState, PieceState, Rect } from '../core/types';

export interface BoardCallbacks {
  onDrop(id: number, x: number, y: number): void;
}

interface Drag {
  id: number;
  el: HTMLCanvasElement;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  originX: number;
  originY: number;
  x: number;
  y: number;
  boardLeft: number;
  boardTop: number;
}

const DRAG_Z = 100000;

function tracePath(
  ctx: CanvasRenderingContext2D,
  cmds: PathCommand[],
  ox: number,
  oy: number,
  sx: number,
  sy: number,
): void {
  const X = (x: number) => (ox + x) * sx;
  const Y = (y: number) => (oy + y) * sy;
  ctx.beginPath();
  for (const c of cmds) {
    if (c.op === 'M') ctx.moveTo(X(c.x), Y(c.y));
    else if (c.op === 'L') ctx.lineTo(X(c.x), Y(c.y));
    else if (c.op === 'C')
      ctx.bezierCurveTo(X(c.c1x), Y(c.c1y), X(c.c2x), Y(c.c2y), X(c.x), Y(c.y));
    else ctx.closePath();
  }
}

/**
 * DOM renderer: each piece is a small canvas drawn once per layout and moved with
 * CSS transforms, so dragging never repaints image pixels.
 */
export class Board {
  private layout: Layout = { frame: { x: 0, y: 0, w: 1, h: 1 }, tray: { x: 0, y: 0, w: 1, h: 1 } };
  private pieceEls = new Map<number, HTMLCanvasElement>();
  private bitmap: ImageBitmap | null = null;
  private state: GameState | null = null;
  private drag: Drag | null = null;
  private frameRequested = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly frameEl: HTMLElement,
    private readonly shape: PieceShape,
    private readonly cb: BoardCallbacks,
  ) {
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('lostpointercapture', this.onUp);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Compute the layout for an image aspect (h/w) before a game exists, e.g. to place the tray. */
  measure(aspect: number): void {
    const r = this.el.getBoundingClientRect();
    this.layout = computeLayout(r.width, r.height, aspect);
    const f = this.layout.frame;
    Object.assign(this.frameEl.style, {
      left: `${f.x}px`,
      top: `${f.y}px`,
      width: `${f.w}px`,
      height: `${f.h}px`,
    });
  }

  /** Tray area in frame units (where new pieces are scattered). */
  trayUnits(): Rect {
    return toFrameUnits(this.layout.tray, this.layout.frame);
  }

  /** Whole board in frame units (where pieces may be dropped). */
  boundsUnits(): Rect {
    const r = this.el.getBoundingClientRect();
    return toFrameUnits({ x: 0, y: 0, w: r.width, h: r.height }, this.layout.frame);
  }

  /** (Re)build all pieces for a new game or image. */
  load(bitmap: ImageBitmap, state: GameState): void {
    this.cancelDrag();
    this.bitmap = bitmap;
    for (const el of this.pieceEls.values()) el.remove();
    this.pieceEls.clear();
    for (const p of state.pieces) {
      const c = document.createElement('canvas');
      c.className = 'piece';
      c.dataset.id = String(p.id);
      this.el.appendChild(c);
      this.pieceEls.set(p.id, c);
    }
    this.state = state;
    this.relayout();
  }

  /** Recompute sizes after the board changed size; redraws piece canvases. */
  relayout(): void {
    const { state, bitmap } = this;
    if (!state || !bitmap) return;
    this.measure(state.imageHeight / state.imageWidth);
    const { frame } = this.layout;
    const g = state.grid;
    const o = this.shape.overhang;
    const cellW = frame.w / g;
    const cellH = frame.h / g;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const p of state.pieces) {
      const c = this.pieceEls.get(p.id);
      if (!c) continue;
      const cssW = cellW * (1 + 2 * o);
      const cssH = cellH * (1 + 2 * o);
      c.style.width = `${cssW}px`;
      c.style.height = `${cssH}px`;
      c.width = Math.max(1, Math.round(cssW * dpr));
      c.height = Math.max(1, Math.round(cssH * dpr));
      this.drawPiece(c, p, bitmap, state);
    }
    this.sync(state);
  }

  private drawPiece(c: HTMLCanvasElement, p: PieceState, bitmap: ImageBitmap, s: GameState): void {
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const o = this.shape.overhang;
    const src = cellSourceRect(p.row, p.col, s.grid, s.imageWidth, s.imageHeight);
    const sx = c.width / (1 + 2 * o);
    const sy = c.height / (1 + 2 * o);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    tracePath(ctx, this.shape.outline(p.row, p.col, s.grid), o, o, sx, sy);
    ctx.clip();
    const ox = src.w * o;
    const oy = src.h * o;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      bitmap,
      src.x - ox,
      src.y - oy,
      src.w + 2 * ox,
      src.h + 2 * oy,
      0,
      0,
      c.width,
      c.height,
    );
    ctx.restore();
  }

  /** Position pieces and update lock/stacking from state. */
  sync(state: GameState): void {
    this.state = state;
    const { frame } = this.layout;
    const o = this.shape.overhang;
    const cellW = frame.w / state.grid;
    const cellH = frame.h / state.grid;
    state.pieces.forEach((p, i) => {
      const el = this.pieceEls.get(p.id);
      if (!el) return;
      if (this.drag?.id === p.id) return;
      const px = toPixels(p, frame);
      this.place(el, px.x - o * cellW, px.y - o * cellH);
      el.style.zIndex = String(p.locked ? 1 : i + 2);
      el.classList.toggle('locked', p.locked);
    });
  }

  private place(el: HTMLElement, x: number, y: number): void {
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  private onDown = (e: PointerEvent): void => {
    if (this.drag || !this.state || !e.isPrimary) return;
    const target = e.target;
    if (!(target instanceof HTMLCanvasElement) || !target.classList.contains('piece')) return;
    const id = Number(target.dataset.id);
    const piece = this.state.pieces.find((p) => p.id === id);
    if (!piece || piece.locked || this.state.completed) return;
    e.preventDefault();
    const { frame } = this.layout;
    const o = this.shape.overhang;
    const pos = toPixels(piece, frame);
    const x = pos.x - (o * frame.w) / this.state.grid;
    const y = pos.y - (o * frame.h) / this.state.grid;
    const board = this.el.getBoundingClientRect();
    target.setPointerCapture(e.pointerId);
    this.drag = {
      id,
      el: target,
      pointerId: e.pointerId,
      offsetX: e.clientX - board.left - x,
      offsetY: e.clientY - board.top - y,
      originX: x,
      originY: y,
      x,
      y,
      boardLeft: board.left,
      boardTop: board.top,
    };
    target.style.zIndex = String(DRAG_Z);
    target.classList.add('dragging');
  };

  private onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    e.preventDefault();
    const r = this.el.getBoundingClientRect();
    const w = d.el.offsetWidth;
    const h = d.el.offsetHeight;
    // Keep at least part of the piece on the board so it can always be grabbed again.
    d.x = Math.min(r.width - w / 2, Math.max(-w / 2, e.clientX - d.boardLeft - d.offsetX));
    d.y = Math.min(r.height - h / 2, Math.max(-h / 2, e.clientY - d.boardTop - d.offsetY));
    if (!this.frameRequested) {
      this.frameRequested = true;
      requestAnimationFrame(() => {
        this.frameRequested = false;
        if (this.drag) this.place(this.drag.el, this.drag.x, this.drag.y);
      });
    }
  };

  private onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId || !this.state) return;
    this.drag = null;
    d.el.classList.remove('dragging');
    if (d.el.hasPointerCapture(d.pointerId)) d.el.releasePointerCapture(d.pointerId);
    const { frame } = this.layout;
    const o = this.shape.overhang;
    const g = this.state.grid;
    const p = fromPixels({ x: d.x + (o * frame.w) / g, y: d.y + (o * frame.h) / g }, frame);
    this.cb.onDrop(d.id, p.x, p.y);
    // If the drop changed nothing (a tap), restore stacking/position.
    if (this.state) this.sync(this.state);
  };

  private cancelDrag(): void {
    if (!this.drag) return;
    this.drag.el.classList.remove('dragging');
    this.drag = null;
  }
}
