import { shuffled, type Rng } from './random';
import type { Rect } from './types';

/**
 * Spread `count` boxes of size w×h over `area` on a jittered grid, in random order.
 * Returns top-left positions; index i belongs to item i. Boxes overlap when the area
 * is too small, but always stay inside it as far as they fit.
 */
export function scatterPositions(
  count: number,
  w: number,
  h: number,
  area: Rect,
  rng: Rng,
): { x: number; y: number }[] {
  if (count <= 0) return [];
  const availW = Math.max(0, area.w - w);
  const availH = Math.max(0, area.h - h);
  // Choose columns so slot spacing roughly matches the area's shape.
  const ratio = (availW + w) / Math.max(1e-9, availH + h);
  const cols = Math.min(count, Math.max(1, Math.round(Math.sqrt(count * ratio))));
  const rows = Math.ceil(count / cols);
  const stepX = cols > 1 ? availW / (cols - 1) : 0;
  const stepY = rows > 1 ? availH / (rows - 1) : 0;

  const slots: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const jx = (rng() - 0.5) * stepX * 0.5;
    const jy = (rng() - 0.5) * stepY * 0.5;
    const x = cols > 1 ? area.x + c * stepX + jx : area.x + rng() * availW;
    const y = rows > 1 ? area.y + r * stepY + jy : area.y + rng() * availH;
    slots.push({
      x: Math.min(area.x + availW, Math.max(area.x, x)),
      y: Math.min(area.y + availH, Math.max(area.y, y)),
    });
  }
  return shuffled(slots, rng);
}
