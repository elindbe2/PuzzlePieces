import { describe, expect, it } from 'vitest';
import { RectShape } from '../../src/core/shape';

describe('RectShape', () => {
  it('outlines the unit cell with no overhang', () => {
    expect(RectShape.overhang).toBe(0);
    const path = RectShape.outline(1, 2, 4);
    expect(path[0]).toEqual({ op: 'M', x: 0, y: 0 });
    expect(path.at(-1)).toEqual({ op: 'Z' });
    const pts = path.flatMap((c) => (c.op === 'L' || c.op === 'M' ? [[c.x, c.y]] : []));
    expect(pts).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]);
  });
});
