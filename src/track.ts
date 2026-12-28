import type { Level } from './levels';

export const WORLD_W = 640;
export const WORLD_H = 360;
/** Playfield bounds. The strip above is the HUD. */
export const BOUNDS = { x0: 6, y0: 34, x1: 634, y1: 354 };

export const GATES = 12;
const FIELD_REACH = 60;

export interface Sample {
  x: number;
  y: number;
  /** Unit tangent, pointing in the racing direction. */
  tx: number;
  ty: number;
  curvature: number;
}

export interface Track {
  level: Level;
  /** Centreline points spaced `step` pixels apart. Sample 0 is the start line. */
  samples: Sample[];
  step: number;
  length: number;
  gateLength: number;
  /** Distance to the centreline per pixel, capped at FIELD_REACH. */
  distance: Float32Array;
  /** Nearest sample per pixel, or -1 when out of reach. */
  nearest: Int16Array;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
    + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
}

function densePoints(level: Level): [number, number][] {
  const n = level.points.length;
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const p = (o: number) => level.points[mod(level.start + k + o, n)];
    const [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
    for (let i = 0; i < 64; i++) {
      const t = i / 64;
      out.push([catmullRom(a[0], b[0], c[0], d[0], t), catmullRom(a[1], b[1], c[1], d[1], t)]);
    }
  }
  return out;
}

export function buildTrack(level: Level): Track {
  const dense = densePoints(level);
  const cumulative = [0];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    cumulative.push(cumulative[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cumulative[dense.length];
  const count = Math.round(length / 2);
  const step = length / count;

  const samples: Sample[] = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const s = i * step;
    while (cumulative[seg + 1] < s) seg++;
    const t = (s - cumulative[seg]) / (cumulative[seg + 1] - cumulative[seg]);
    const a = dense[seg];
    const b = dense[(seg + 1) % dense.length];
    samples.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: 0, ty: 0, curvature: 0 });
  }
  for (let i = 0; i < count; i++) {
    const a = samples[mod(i - 1, count)];
    const b = samples[(i + 1) % count];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    samples[i].tx = (b.x - a.x) / l;
    samples[i].ty = (b.y - a.y) / l;
  }
  for (let i = 0; i < count; i++) {
    const a = samples[mod(i - 6, count)];
    const b = samples[(i + 6) % count];
    samples[i].curvature = (a.tx * b.ty - a.ty * b.tx) / (12 * step);
  }

  const distance = new Float32Array(WORLD_W * WORLD_H).fill(FIELD_REACH);
  const nearest = new Int16Array(WORLD_W * WORLD_H).fill(-1);
  samples.forEach((p, i) => {
    const x0 = Math.max(0, Math.floor(p.x - FIELD_REACH));
    const x1 = Math.min(WORLD_W - 1, Math.ceil(p.x + FIELD_REACH));
    const y0 = Math.max(0, Math.floor(p.y - FIELD_REACH));
    const y1 = Math.min(WORLD_H - 1, Math.ceil(p.y + FIELD_REACH));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        const k = y * WORLD_W + x;
        if (d < distance[k]) {
          distance[k] = d;
          nearest[k] = i;
        }
      }
    }
  });

  return { level, samples, step, length, gateLength: length / GATES, distance, nearest };
}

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
