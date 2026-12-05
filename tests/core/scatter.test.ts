import { describe, expect, it } from 'vitest';
import { seededRng } from '../../src/core/random';
import { scatterPositions } from '../../src/core/scatter';

describe('scatterPositions', () => {
  const area = { x: 0, y: 1.05, w: 1, h: 0.8 };
  it.each([9, 16, 36, 64])('keeps %i pieces inside the area', (n) => {
    const s = Math.sqrt(n);
    const pos = scatterPositions(n, 1 / s, 1 / s, area, seededRng(n));
    expect(pos).toHaveLength(n);
    for (const p of pos) {
      expect(p.x).toBeGreaterThanOrEqual(area.x);
      expect(p.y).toBeGreaterThanOrEqual(area.y);
      expect(p.x + 1 / s).toBeLessThanOrEqual(area.x + area.w + 1e-9);
      expect(p.y + 1 / s).toBeLessThanOrEqual(area.y + area.h + 1e-9);
    }
  });
  it('spreads pieces out rather than stacking them', () => {
    const pos = scatterPositions(16, 0.25, 0.25, area, seededRng(3));
    const distinct = new Set(pos.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`));
    expect(distinct.size).toBe(16);
  });
  it('handles an area smaller than a piece', () => {
    const pos = scatterPositions(4, 2, 2, area, seededRng(1));
    for (const p of pos) expect(p).toEqual({ x: area.x, y: area.y });
  });
  it('returns nothing for zero pieces', () => {
    expect(scatterPositions(0, 1, 1, area, seededRng(1))).toEqual([]);
  });
});
