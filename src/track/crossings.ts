import type { Centreline, Crossing } from './types';

export function findCrossings({ samples, length, step }: Centreline): Crossing[] {
  const n = samples.length;
  const apart = Math.round(length / 8 / step);
  const found: Crossing[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + apart; j < Math.min(n, i + n - apart); j++) {
      const a = samples[i];
      const b = samples[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) > step) continue;
      if (found.some((c) => Math.hypot(c.x - a.x, c.y - a.y) < 20)) continue;
      found.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, first: i, second: j });
    }
  }
  return found;
}
