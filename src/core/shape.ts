import type { GridSize } from './types';

/**
 * Outline of a piece in *cell units*: (0,0) is the cell's top-left, (1,1) its bottom-right.
 * Shapes may extend past the cell by up to `overhang` (e.g. jigsaw tabs).
 */
export type PathCommand =
  | { op: 'M'; x: number; y: number }
  | { op: 'L'; x: number; y: number }
  | { op: 'C'; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { op: 'Z' };

export interface PieceShape {
  /** How far (in cell units) the outline may extend outside the cell on each side. */
  readonly overhang: number;
  outline(row: number, col: number, grid: GridSize): PathCommand[];
}

/** v1: plain rectangular tiles. */
export const RectShape: PieceShape = {
  overhang: 0,
  outline() {
    return [
      { op: 'M', x: 0, y: 0 },
      { op: 'L', x: 1, y: 0 },
      { op: 'L', x: 1, y: 1 },
      { op: 'L', x: 0, y: 1 },
      { op: 'Z' },
    ];
  },
};
