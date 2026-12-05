import type { Rect } from './types';

export interface Layout {
  /** Puzzle frame in screen pixels, relative to the board element. */
  frame: Rect;
  /** Scatter tray in screen pixels, relative to the board element. */
  tray: Rect;
}

export const LAYOUT_MARGIN = 8;
/** Fraction of the long axis the frame may take; the rest is tray. */
const FRAME_SHARE = 0.56;

/**
 * Split the board into a puzzle frame and a tray. Portrait: frame on top, tray below.
 * Landscape: frame left, tray right. `aspect` is image height / width.
 */
export function computeLayout(
  boardW: number,
  boardH: number,
  aspect: number,
  margin = LAYOUT_MARGIN,
): Layout {
  const portrait = boardH >= boardW;
  if (portrait) {
    const maxW = Math.max(1, boardW - 2 * margin);
    const maxH = Math.max(1, (boardH - 3 * margin) * FRAME_SHARE);
    const w = Math.min(maxW, maxH / aspect);
    const h = w * aspect;
    const frame = { x: (boardW - w) / 2, y: margin, w, h };
    const trayY = frame.y + h + margin;
    return {
      frame,
      tray: { x: margin, y: trayY, w: maxW, h: Math.max(1, boardH - trayY - margin) },
    };
  }
  const maxH = Math.max(1, boardH - 2 * margin);
  const maxW = Math.max(1, (boardW - 3 * margin) * FRAME_SHARE);
  const h = Math.min(maxH, maxW * aspect);
  const w = h / aspect;
  const frame = { x: margin, y: (boardH - h) / 2, w, h };
  const trayX = frame.x + w + margin;
  return {
    frame,
    tray: { x: trayX, y: margin, w: Math.max(1, boardW - trayX - margin), h: maxH },
  };
}

/** Convert a pixel rect (board-relative) into frame units. */
export function toFrameUnits(r: Rect, frame: Rect): Rect {
  return {
    x: (r.x - frame.x) / frame.w,
    y: (r.y - frame.y) / frame.h,
    w: r.w / frame.w,
    h: r.h / frame.h,
  };
}

/** Convert a point in frame units to board pixels. */
export function toPixels(p: { x: number; y: number }, frame: Rect): { x: number; y: number } {
  return { x: frame.x + p.x * frame.w, y: frame.y + p.y * frame.h };
}

/** Convert a board-pixel point to frame units. */
export function fromPixels(p: { x: number; y: number }, frame: Rect): { x: number; y: number } {
  return { x: (p.x - frame.x) / frame.w, y: (p.y - frame.y) / frame.h };
}

/** Clamp a w×h box's top-left so the box stays inside `bounds` (as far as it fits). */
export function clampInto(
  p: { x: number; y: number },
  w: number,
  h: number,
  bounds: Rect,
): { x: number; y: number } {
  const maxX = Math.max(bounds.x, bounds.x + bounds.w - w);
  const maxY = Math.max(bounds.y, bounds.y + bounds.h - h);
  return {
    x: Math.min(maxX, Math.max(bounds.x, p.x)),
    y: Math.min(maxY, Math.max(bounds.y, p.y)),
  };
}
