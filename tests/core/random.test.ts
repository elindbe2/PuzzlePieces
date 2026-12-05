import { describe, expect, it } from 'vitest';
import { seededRng, shuffled } from '../../src/core/random';

describe('random', () => {
  it('is deterministic per seed and in [0,1)', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('shuffles into a permutation without mutating the input', () => {
    const input = Array.from({ length: 64 }, (_, i) => i);
    const out = shuffled(input, seededRng(1));
    expect(input).toEqual(Array.from({ length: 64 }, (_, i) => i));
    expect([...out].sort((x, y) => x - y)).toEqual(input);
    expect(out).not.toEqual(input);
  });
});
