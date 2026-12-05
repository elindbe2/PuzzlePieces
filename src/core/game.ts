import { clampInto } from './layout';
import type { Rng } from './random';
import { scatterPositions } from './scatter';
import { cellSize, cellTarget } from './slicing';
import { isNearTarget } from './snapping';
import type { GameState, GridSize, PieceState, Rect } from './types';

/** Movement smaller than this (frame units) counts as a tap, not a move. */
const MOVE_EPSILON = 1e-4;

/** Create a fresh, shuffled game. `tray` is in frame units. */
export function newGame(
  grid: GridSize,
  imageWidth: number,
  imageHeight: number,
  tray: Rect,
  rng: Rng,
): GameState {
  const { w, h } = cellSize(grid);
  const positions = scatterPositions(grid * grid, w, h, tray, rng);
  const pieces: PieceState[] = [];
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const id = row * grid + col;
      const p = positions[id] ?? { x: tray.x, y: tray.y };
      pieces.push({ id, row, col, x: p.x, y: p.y, locked: false });
    }
  }
  return {
    grid,
    imageWidth,
    imageHeight,
    pieces,
    moves: 0,
    elapsedMs: 0,
    completed: false,
  };
}

export function aspectOf(state: GameState): number {
  return state.imageHeight / state.imageWidth;
}

export function isComplete(state: GameState): boolean {
  return state.pieces.length > 0 && state.pieces.every((p) => p.locked);
}

export interface DropResult {
  state: GameState;
  snapped: boolean;
}

/**
 * Drop piece `id` at (x, y) in frame units. Counts a move if it actually moved, snaps and
 * locks it when near its target, and moves it to the top of the stacking order.
 */
export function dropPiece(state: GameState, id: number, x: number, y: number): DropResult {
  const piece = state.pieces.find((p) => p.id === id);
  if (!piece || piece.locked || state.completed) return { state, snapped: false };
  const moved = Math.abs(piece.x - x) > MOVE_EPSILON || Math.abs(piece.y - y) > MOVE_EPSILON;
  if (!moved) return { state, snapped: false };

  const snapped = isNearTarget(piece.row, piece.col, x, y, state.grid, aspectOf(state));
  const pos = snapped ? cellTarget(piece.row, piece.col, state.grid) : { x, y };
  const updated: PieceState = { ...piece, ...pos, locked: snapped };
  const pieces = [...state.pieces.filter((p) => p.id !== id), updated];
  const next: GameState = { ...state, pieces, moves: state.moves + 1 };
  return { state: { ...next, completed: isComplete(next) }, snapped };
}

/** Advance the timer, unless finished. */
export function tick(state: GameState, ms: number): GameState {
  if (state.completed || ms <= 0) return state;
  return { ...state, elapsedMs: state.elapsedMs + ms };
}

/** Re-shuffle the same photo and grid; resets moves and time. */
export function restart(state: GameState, tray: Rect, rng: Rng): GameState {
  return newGame(state.grid, state.imageWidth, state.imageHeight, tray, rng);
}

/** Keep loose pieces reachable after the board changed size (rotation, resume on new device). */
export function clampPieces(state: GameState, bounds: Rect): GameState {
  const { w, h } = cellSize(state.grid);
  let changed = false;
  const pieces = state.pieces.map((p) => {
    if (p.locked) return p;
    const c = clampInto(p, w, h, bounds);
    if (c.x === p.x && c.y === p.y) return p;
    changed = true;
    return { ...p, ...c };
  });
  return changed ? { ...state, pieces } : state;
}

/** "m:ss" or "h:mm:ss". */
export function formatTime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const hrs = Math.floor(total / 3600);
  const ss = String(s).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
