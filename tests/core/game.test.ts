import { describe, expect, it } from 'vitest';
import {
  clampPieces,
  dropPiece,
  formatTime,
  isComplete,
  newGame,
  restart,
  tick,
} from '../../src/core/game';
import { seededRng } from '../../src/core/random';
import { cellTarget } from '../../src/core/slicing';
import type { GameState } from '../../src/core/types';

const tray = { x: 0, y: 1.05, w: 1, h: 0.9 };
const make = (grid: 3 | 4 | 6 | 8 = 3) => newGame(grid, 1200, 900, tray, seededRng(7));

function solve(state: GameState): GameState {
  let s = state;
  for (const p of state.pieces) {
    const t = cellTarget(p.row, p.col, s.grid);
    s = dropPiece(s, p.id, t.x, t.y).state;
  }
  return s;
}

describe('newGame', () => {
  it('creates grid² unlocked pieces in the tray', () => {
    const g = make(4);
    expect(g.pieces).toHaveLength(16);
    expect(new Set(g.pieces.map((p) => p.id)).size).toBe(16);
    for (const p of g.pieces) {
      expect(p.locked).toBe(false);
      expect(p.id).toBe(p.row * 4 + p.col);
      expect(p.y).toBeGreaterThanOrEqual(tray.y);
    }
    expect(g.moves).toBe(0);
    expect(g.elapsedMs).toBe(0);
    expect(g.completed).toBe(false);
  });
});

describe('dropPiece', () => {
  it('moves a piece without snapping when far away', () => {
    const g = make();
    const { state, snapped } = dropPiece(g, 4, 0.9, 1.5);
    expect(snapped).toBe(false);
    expect(state.moves).toBe(1);
    expect(state.pieces.at(-1)).toMatchObject({ id: 4, x: 0.9, y: 1.5, locked: false });
    expect(g.moves).toBe(0); // immutability
  });
  it('snaps and locks when released near the target', () => {
    const g = make();
    const t = cellTarget(1, 1, 3);
    const { state, snapped } = dropPiece(g, 4, t.x + 0.02, t.y - 0.02);
    expect(snapped).toBe(true);
    const p = state.pieces.find((q) => q.id === 4);
    expect(p).toMatchObject({ x: t.x, y: t.y, locked: true });
  });
  it('ignores taps that did not move the piece', () => {
    const g = make();
    const [p] = g.pieces;
    if (!p) throw new Error('no pieces');
    expect(dropPiece(g, p.id, p.x, p.y).state).toBe(g);
  });
  it('ignores locked pieces and unknown ids', () => {
    const g = make();
    const t = cellTarget(0, 0, 3);
    const s = dropPiece(g, 0, t.x, t.y).state;
    expect(dropPiece(s, 0, 0.5, 1.5).state).toBe(s);
    expect(dropPiece(s, 999, 0.5, 1.5).state).toBe(s);
  });
});

describe('completion', () => {
  it.each([3, 4, 6, 8] as const)('completes a %i×%i puzzle once every piece is placed', (n) => {
    const g = make(n);
    expect(isComplete(g)).toBe(false);
    const done = solve(g);
    expect(done.completed).toBe(true);
    expect(done.moves).toBe(n * n);
  });
  it('is not complete with one piece missing', () => {
    const g = make();
    let s = g;
    for (const p of g.pieces.slice(1)) {
      const t = cellTarget(p.row, p.col, 3);
      s = dropPiece(s, p.id, t.x, t.y).state;
    }
    expect(s.completed).toBe(false);
  });
});

describe('tick / restart', () => {
  it('accumulates time until complete', () => {
    const g = tick(tick(make(), 1000), 500);
    expect(g.elapsedMs).toBe(1500);
    const done = solve(g);
    expect(tick(done, 1000).elapsedMs).toBe(1500);
  });
  it('restart keeps photo and grid, resets progress', () => {
    const g = tick(dropPiece(make(4), 0, 0.5, 1.5).state, 5000);
    const r = restart(g, tray, seededRng(9));
    expect(r.grid).toBe(4);
    expect(r.imageWidth).toBe(1200);
    expect(r.moves).toBe(0);
    expect(r.elapsedMs).toBe(0);
    expect(r.pieces.every((p) => !p.locked)).toBe(true);
  });
});

describe('clampPieces', () => {
  it('pulls loose pieces into bounds and leaves locked ones alone', () => {
    let g = make();
    g = dropPiece(g, 0, 0, 0).state; // snaps + locks at (0,0)
    g = dropPiece(g, 1, 5, 5).state;
    const c = clampPieces(g, { x: 0, y: 0, w: 1, h: 2 });
    expect(c.pieces.find((p) => p.id === 1)).toMatchObject({ x: 1 - 1 / 3, y: 2 - 1 / 3 });
    expect(c.pieces.find((p) => p.id === 0)).toMatchObject({ x: 0, y: 0, locked: true });
  });
  it('returns the same object when nothing changes', () => {
    const g = make();
    expect(clampPieces(g, { x: -10, y: -10, w: 100, h: 100 })).toBe(g);
  });
});

describe('formatTime', () => {
  it('formats minutes and hours', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65_400)).toBe('1:05');
    expect(formatTime(3_725_000)).toBe('1:02:05');
  });
});
