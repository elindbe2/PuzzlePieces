/** Supported grid sizes (pieces per side). */
export const GRID_SIZES = [3, 4, 6, 8] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Coordinates are in "frame units": the puzzle frame spans x ∈ [0, 1] and y ∈ [0, 1],
 * independent of screen size. Pieces outside the frame (in the tray) have coordinates
 * outside that range. A piece's (x, y) is its top-left corner.
 */
export interface PieceState {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  locked: boolean;
}

export interface GameState {
  grid: GridSize;
  /** Image width / height in pixels (after downscaling). */
  imageWidth: number;
  imageHeight: number;
  pieces: PieceState[];
  moves: number;
  elapsedMs: number;
  completed: boolean;
}

export function isGridSize(n: unknown): n is GridSize {
  return typeof n === 'number' && (GRID_SIZES as readonly number[]).includes(n);
}
