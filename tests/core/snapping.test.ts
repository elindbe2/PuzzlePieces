import { describe, expect, it } from 'vitest';
import { isNearTarget } from '../../src/core/snapping';

describe('isNearTarget', () => {
  // 4×4 grid: cell is 0.25 wide; threshold = 0.25 * 0.25 = 0.0625 for a square image.
  it('snaps exactly on target and within the threshold', () => {
    expect(isNearTarget(1, 2, 0.5, 0.25, 4, 1)).toBe(true);
    expect(isNearTarget(1, 2, 0.5 + 0.06, 0.25, 4, 1)).toBe(true);
    expect(isNearTarget(1, 2, 0.5 + 0.04, 0.25 + 0.04, 4, 1)).toBe(true);
  });
  it('does not snap outside the threshold', () => {
    expect(isNearTarget(1, 2, 0.5 + 0.07, 0.25, 4, 1)).toBe(false);
    expect(isNearTarget(1, 2, 0.5 + 0.05, 0.25 + 0.05, 4, 1)).toBe(false);
    expect(isNearTarget(1, 2, 0, 0, 4, 1)).toBe(false);
  });
  it('accounts for non-square images', () => {
    // Wide image (aspect 0.5): cells are half as tall as wide -> threshold = 0.25 * 0.5/4.
    // A y-offset of 0.2 frame units is 0.1 frame-widths: too far.
    expect(isNearTarget(0, 0, 0, 0.2, 4, 0.5)).toBe(false);
    // y-offset 0.05 frame units = 0.025 frame-widths <= 0.03125: snaps.
    expect(isNearTarget(0, 0, 0, 0.05, 4, 0.5)).toBe(true);
  });
});
