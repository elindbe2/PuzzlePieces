import { describe, expect, it } from 'vitest';
import { cellSize, cellSourceRect, cellTarget, fitWithin } from '../../src/core/slicing';
import { GRID_SIZES } from '../../src/core/types';

describe('fitWithin', () => {
  it('downscales the long edge to the max', () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ w: 2000, h: 1500 });
    expect(fitWithin(3000, 6000, 2000)).toEqual({ w: 1000, h: 2000 });
  });
  it('never upscales', () => {
    expect(fitWithin(800, 600, 2000)).toEqual({ w: 800, h: 600 });
  });
  it('rejects empty images', () => {
    expect(() => fitWithin(0, 10, 2000)).toThrow(RangeError);
  });
});

describe('cellSourceRect', () => {
  it.each(GRID_SIZES)('tiles a %i×%i grid over the image exactly', (grid) => {
    const W = 1001;
    const H = 757;
    let area = 0;
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const rect = cellSourceRect(r, c, grid, W, H);
        area += rect.w * rect.h;
        if (c + 1 < grid) expect(cellSourceRect(r, c + 1, grid, W, H).x).toBe(rect.x + rect.w);
        if (r + 1 < grid) expect(cellSourceRect(r + 1, c, grid, W, H).y).toBe(rect.y + rect.h);
      }
    }
    expect(area).toBe(W * H);
    const last = cellSourceRect(grid - 1, grid - 1, grid, W, H);
    expect(last.x + last.w).toBe(W);
    expect(last.y + last.h).toBe(H);
  });
});

describe('cellTarget / cellSize', () => {
  it('maps cells to frame units', () => {
    expect(cellTarget(0, 0, 4)).toEqual({ x: 0, y: 0 });
    expect(cellTarget(3, 1, 4)).toEqual({ x: 0.25, y: 0.75 });
    expect(cellSize(8)).toEqual({ w: 0.125, h: 0.125 });
  });
});
