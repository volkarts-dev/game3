import type { Track } from '../track/types';

/** True where both lanes of a crossing overlap. */
export function inJunction(track: Track, x: number, y: number): boolean {
  const { samples, crossings, level } = track;
  if (!crossings.some((c) => Math.hypot(x - c.x, y - c.y) <= level.halfWidth * 1.6)) return false;
  const n = samples.length;
  let first = -1;
  for (let i = 0; i < n; i++) {
    if (Math.hypot(samples[i].x - x, samples[i].y - y) > level.halfWidth - 3) continue;
    if (first < 0) first = i;
    // Close in space but far apart along the lap: this is the other lane.
    else if (Math.min(i - first, n - i + first) > n / 8) return true;
  }
  return false;
}
