import { cellTarget } from './slicing';
import type { GridSize } from './types';

/** Snap when within this fraction of the cell's smaller side. */
export const SNAP_FRACTION = 0.25;

/**
 * Is (x, y) close enough to the cell's correct position to snap?
 * Frame units are non-uniform (x scales with frame width, y with frame height), so the
 * distance is measured in frame-width units using `aspect` = image height / width.
 */
export function isNearTarget(
  row: number,
  col: number,
  x: number,
  y: number,
  grid: GridSize,
  aspect: number,
  fraction = SNAP_FRACTION,
): boolean {
  const t = cellTarget(row, col, grid);
  const dx = x - t.x;
  const dy = (y - t.y) * aspect;
  const threshold = fraction * Math.min(1 / grid, aspect / grid);
  return dx * dx + dy * dy <= threshold * threshold;
}
