import { mod } from '../core/math';
import type { Centreline, Level, Sample } from './types';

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
