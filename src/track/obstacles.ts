import { random } from '../core/random';
import { BOUNDS, WORLD_W } from '../core/world';
import type { Crossing, Level, Obstacle, Sample } from './types';

/** Tyre stacks on the crossing corners stop players from turning straight into the other branch. */
export function cornerTyres(crossings: Crossing[], samples: Sample[], halfWidth: number, distance: Float32Array): Obstacle[] {
  return crossings.flatMap((c) => {
    const a = samples[c.first];
    const b = samples[c.second];
    return [1, -1].flatMap((sign) => {
      const dx = a.tx + sign * b.tx;
      const dy = a.ty + sign * b.ty;
      const l = Math.hypot(dx, dy);
      const sine = Math.abs((dx * a.ty - dy * a.tx) / l);
      return [1, -1].map((side): Obstacle => {
        // Lanes that bend towards the corner need the stack a little further out.
        for (let reach = (halfWidth + 10) / sine; ; reach++) {
          const x = Math.round(c.x + (side * dx * reach) / l);
          const y = Math.round(c.y + (side * dy * reach) / l);
          if (reach > 200 || distance[y * WORLD_W + x] > halfWidth + 9) return { kind: 'tyres', r: 7, x, y };
        }
      });
    });
  });
}

/**
 * Scatter stones and a can over the open lawn. The first spot stays empty: dropping its draw
 * would move every other object on the existing levels.
 */
export function scatter(level: Level, distance: Float32Array): Obstacle[] {
  const rand = random(level.seed);
  const placed: Obstacle[] = [];
  for (let i = 0; i < 400 && placed.length < 8; i++) {
    const kind = placed.length === 2 ? 'can' : 'stone';
    const r = placed.length === 0 ? 7 : kind === 'can' ? 8 : 6 + Math.floor(rand() * 3);
    const x = Math.round(BOUNDS.x0 + 14 + rand() * (BOUNDS.x1 - BOUNDS.x0 - 28));
    const y = Math.round(BOUNDS.y0 + 14 + rand() * (BOUNDS.y1 - BOUNDS.y0 - 28));
    if (distance[y * WORLD_W + x] < level.halfWidth + 10 + r) continue;
    if (placed.some((o) => Math.hypot(o.x - x, o.y - y) < 55)) continue;
    placed.push({ kind, x, y, r });
  }
  return placed.slice(1);
}
