import type { GridSize, Rect } from './types';

/** Scale (w, h) down so the long edge is at most `maxEdge`. Never upscales. */
export function fitWithin(w: number, h: number, maxEdge: number): { w: number; h: number } {
  if (w <= 0 || h <= 0) throw new RangeError('Image dimensions must be positive');
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/**
 * Pixel rectangle of the image covered by cell (row, col). Boundaries are rounded so that
 * neighbouring cells share edges exactly and the union covers the whole image.
 */
export function cellSourceRect(
  row: number,
  col: number,
  grid: GridSize,
  imageWidth: number,
  imageHeight: number,
): Rect {
  const x0 = Math.round((col * imageWidth) / grid);
  const x1 = Math.round(((col + 1) * imageWidth) / grid);
  const y0 = Math.round((row * imageHeight) / grid);
  const y1 = Math.round(((row + 1) * imageHeight) / grid);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Correct top-left of a cell in frame units. */
export function cellTarget(row: number, col: number, grid: GridSize): { x: number; y: number } {
  return { x: col / grid, y: row / grid };
}

/** Size of one cell in frame units (always 1/grid on each axis). */
export function cellSize(grid: GridSize): { w: number; h: number } {
  return { w: 1 / grid, h: 1 / grid };
}
