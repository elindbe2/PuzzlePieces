import { describe, expect, it } from 'vitest';
import {
  clampInto,
  computeLayout,
  fromPixels,
  toFrameUnits,
  toPixels,
} from '../../src/core/layout';

const inside = (inner: { x: number; y: number; w: number; h: number }, w: number, h: number) =>
  inner.x >= 0 && inner.y >= 0 && inner.x + inner.w <= w + 1e-9 && inner.y + inner.h <= h + 1e-9;

describe('computeLayout', () => {
  it('portrait 360px phone: frame on top, tray below, no overlap', () => {
    const { frame, tray } = computeLayout(360, 640, 0.75);
    expect(frame.w / frame.h).toBeCloseTo(1 / 0.75);
    expect(frame.w).toBeLessThanOrEqual(344);
    expect(tray.y).toBeGreaterThanOrEqual(frame.y + frame.h);
    expect(inside(frame, 360, 640)).toBe(true);
    expect(inside(tray, 360, 640)).toBe(true);
    expect(tray.h).toBeGreaterThan(200);
  });
  it('tall image is limited by height in portrait', () => {
    const { frame } = computeLayout(360, 640, 2);
    expect(frame.h).toBeLessThanOrEqual(640 * 0.56);
    expect(frame.w * 2).toBeCloseTo(frame.h);
  });
  it('landscape: frame left, tray right', () => {
    const { frame, tray } = computeLayout(800, 360, 0.75);
    expect(tray.x).toBeGreaterThanOrEqual(frame.x + frame.w);
    expect(inside(frame, 800, 360)).toBe(true);
    expect(inside(tray, 800, 360)).toBe(true);
  });
});

describe('unit conversion', () => {
  const frame = { x: 10, y: 20, w: 200, h: 100 };
  it('round-trips points', () => {
    const p = toPixels({ x: 0.5, y: 1.5 }, frame);
    expect(p).toEqual({ x: 110, y: 170 });
    expect(fromPixels(p, frame)).toEqual({ x: 0.5, y: 1.5 });
  });
  it('converts rects', () => {
    expect(toFrameUnits({ x: 10, y: 120, w: 200, h: 50 }, frame)).toEqual({
      x: 0,
      y: 1,
      w: 1,
      h: 0.5,
    });
  });
});

describe('clampInto', () => {
  const b = { x: 0, y: 0, w: 1, h: 2 };
  it('pulls boxes back inside', () => {
    expect(clampInto({ x: -1, y: 5 }, 0.25, 0.25, b)).toEqual({ x: 0, y: 1.75 });
    expect(clampInto({ x: 0.5, y: 0.5 }, 0.25, 0.25, b)).toEqual({ x: 0.5, y: 0.5 });
  });
  it('pins to the top-left when the box is bigger than the bounds', () => {
    expect(clampInto({ x: 3, y: 3 }, 2, 3, b)).toEqual({ x: 0, y: 0 });
  });
});
