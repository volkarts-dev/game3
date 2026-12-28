import type { Level, Obstacle } from './levels';
import { random } from './random';

export const WORLD_W = 640;
export const WORLD_H = 360;
/** Playfield bounds. The strip above is the HUD. */
export const BOUNDS = { x0: 6, y0: 34, x1: 634, y1: 354 };

/** Close enough together that cutting across the grass between two lanes skips some. */
const GATE_SPACING = 75;
const FIELD_REACH = 60;

export interface Sample {
  x: number;
  y: number;
  /** Unit tangent, pointing in the racing direction. */
  tx: number;
  ty: number;
  curvature: number;
}

export interface Crossing { x: number; y: number; first: number; second: number }

/** The cheap part of a track: enough for a map in the menu. */
export interface Centreline {
  /** Centreline points spaced `step` pixels apart. Sample 0 is the start line. */
  samples: Sample[];
  step: number;
  length: number;
}

export interface Track extends Centreline {
  level: Level;
  /** Where the track crosses itself at grade. */
  crossings: Crossing[];
  obstacles: Obstacle[];
  gates: number;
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

export function buildCentreline(level: Level): Centreline {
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
  return { samples, step, length };
}

function findCrossings({ samples, length, step }: Centreline): Crossing[] {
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

/** Tyre stacks on the crossing corners stop players from turning straight into the other branch. */
function cornerTyres(crossings: Crossing[], samples: Sample[], halfWidth: number, distance: Float32Array): Obstacle[] {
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

/** Scatter garden objects over the open lawn: a sprinkler first, then stones and a can. */
function scatter(level: Level, distance: Float32Array): Obstacle[] {
  const rand = random(level.seed);
  const placed: Obstacle[] = [];
  for (let i = 0; i < 400 && placed.length < 8; i++) {
    const kind = placed.length === 0 ? 'sprinkler' : placed.length === 2 ? 'can' : 'stone';
    const r = kind === 'stone' ? 6 + Math.floor(rand() * 3) : kind === 'can' ? 8 : 7;
    const x = Math.round(BOUNDS.x0 + 14 + rand() * (BOUNDS.x1 - BOUNDS.x0 - 28));
    const y = Math.round(BOUNDS.y0 + 14 + rand() * (BOUNDS.y1 - BOUNDS.y0 - 28));
    if (distance[y * WORLD_W + x] < level.halfWidth + 10 + r) continue;
    if (placed.some((o) => Math.hypot(o.x - x, o.y - y) < 55)) continue;
    placed.push({ kind, x, y, r });
  }
  return placed;
}

export function buildTrack(level: Level): Track {
  const line = buildCentreline(level);
  const { samples, length } = line;
  const distance = new Float32Array(WORLD_W * WORLD_H).fill(FIELD_REACH ** 2);
  const nearest = new Int16Array(WORLD_W * WORLD_H).fill(-1);
  samples.forEach((p, i) => {
    const x0 = Math.max(0, Math.floor(p.x - FIELD_REACH));
    const x1 = Math.min(WORLD_W - 1, Math.ceil(p.x + FIELD_REACH));
    const y0 = Math.max(0, Math.floor(p.y - FIELD_REACH));
    const y1 = Math.min(WORLD_H - 1, Math.ceil(p.y + FIELD_REACH));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
        const k = y * WORLD_W + x;
        if (d < distance[k]) {
          distance[k] = d;
          nearest[k] = i;
        }
      }
    }
  });

  for (let k = 0; k < distance.length; k++) distance[k] = Math.sqrt(distance[k]);

  const crossings = findCrossings(line);
  const gates = Math.round(length / GATE_SPACING);
  const obstacles = [
    ...cornerTyres(crossings, samples, level.halfWidth, distance),
    ...(level.obstacles ?? scatter(level, distance)),
  ];
  return { ...line, level, crossings, obstacles, gates, gateLength: length / gates, distance, nearest };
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
