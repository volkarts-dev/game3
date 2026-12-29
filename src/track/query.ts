import { mod } from '../core/math';
import { WORLD_H, WORLD_W } from '../core/world';
import { FIELD_REACH } from './distance-field';
import type { Sample, Track } from './types';

export function distanceAt(track: Track, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  if (xi < 0 || yi < 0 || xi >= WORLD_W || yi >= WORLD_H) return FIELD_REACH;
  return track.distance[yi * WORLD_W + xi];
}

export function onGrass(track: Track, x: number, y: number): boolean {
  return distanceAt(track, x, y) > track.level.halfWidth + 4;
}

/**
 * Follow a cart along the centreline. Searching only near the previous sample keeps the cart on
 * its own branch while it drives over the crossing. If it really left that branch, jump to the
 * branch it is on now.
 */
export function locate(track: Track, x: number, y: number, previous: number): number {
  const { samples, level } = track;
  const n = samples.length;
  let best = previous;
  let bestD = Infinity;
  for (let o = -15; o <= 15; o++) {
    const i = mod(previous + o, n);
    const d = Math.hypot(samples[i].x - x, samples[i].y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > level.halfWidth + 12) {
    const xi = Math.min(WORLD_W - 1, Math.max(0, Math.floor(x)));
    const yi = Math.min(WORLD_H - 1, Math.max(0, Math.floor(y)));
    const k = yi * WORLD_W + xi;
    if (track.nearest[k] >= 0 && track.distance[k] < bestD - 6) return track.nearest[k];
  }
  return best;
}

export function sampleAt(track: Track, s: number): Sample {
  return track.samples[mod(Math.round(s / track.step), track.samples.length)];
}

/** Position and heading of a grid slot behind the start line. */
export function gridSlot(track: Track, slot: number) {
  const s = track.length - (18 + slot * 15);
  const p = sampleAt(track, s);
  const side = slot % 2 === 0 ? -11 : 11;
  return { x: p.x - p.ty * side, y: p.y + p.tx * side, angle: Math.atan2(p.ty, p.tx), s };
}
