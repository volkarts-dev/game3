import { BOUNDS, WORLD_H, WORLD_W } from '../core/world';
import type { Centreline, Level } from '../track/types';

const SCALE = 0.16;
/** Room for the marker, which reaches a little past the outline. */
const MARGIN = 2;
export const MAP_W = Math.ceil(WORLD_W * SCALE) + MARGIN * 2;
export const MAP_H = Math.ceil((WORLD_H - BOUNDS.y0) * SCALE) + MARGIN * 2;

/** A run of pixels: x, y, width and height, relative to the corner of the map. */
export type Run = [x: number, y: number, w: number, h: number];

export interface TrackMap {
  /** The track with its outline, to be drawn below `road`. */
  outline: Run[];
  road: Run[];
  /** The start line: at a right angle to the track, and one pixel past the outline on both sides. */
  start: Run[];
  /** Points along the lap, for the dot that shows the racing direction. */
  lap: [number, number][];
}

/** The small map of a track, worked out pixel by pixel. */
export function buildTrackMap({ samples, step }: Centreline, level: Level): TrackMap {
  const [first] = samples;
  // Move the map by less than a pixel, so that the start is on a pixel corner. Then both halves of the
  // start line, and the edges of the track beside it, come out the same.
  const startX = Math.round(first.x * SCALE);
  const startY = Math.round((first.y - BOUNDS.y0) * SCALE);
  const points = samples.map((p): [number, number] => [(p.x - first.x) * SCALE + startX, (p.y - first.y) * SCALE + startY]);

  const half = level.halfWidth * SCALE - 0.4;
  const distance = distances(points, half + 1);
  const every = Math.max(1, Math.round(11 / step));
  return {
    outline: runs(distance, half + 1),
    road: runs(distance, half),
    start: startLine(startX, startY, first.tx, first.ty, half + 2),
    lap: points.filter((_, i) => i % every === 0).map(([x, y]) => [Math.round(x), Math.round(y)]),
  };
}

/** Distance from the middle of every pixel to the centreline, as far as `reach`. */
function distances(points: [number, number][], reach: number): Float32Array {
  const field = new Float32Array(MAP_W * MAP_H).fill(Infinity);
  for (const [px, py] of points) {
    for (let y = Math.max(-MARGIN, Math.floor(py - reach)); y < Math.min(MAP_H - MARGIN, py + reach); y++) {
      for (let x = Math.max(-MARGIN, Math.floor(px - reach)); x < Math.min(MAP_W - MARGIN, px + reach); x++) {
        const k = (y + MARGIN) * MAP_W + x + MARGIN;
        field[k] = Math.min(field[k], Math.hypot(x + 0.5 - px, y + 0.5 - py));
      }
    }
  }
  return field;
}

function runs(distance: Float32Array, reach: number): Run[] {
  const out: Run[] = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const from = x;
      while (x < MAP_W && distance[y * MAP_W + x] <= reach) x++;
      if (x > from) out.push([from - MARGIN, y - MARGIN, x - from, 1]);
    }
  }
  return out;
}

/** Two pixels thick, in even steps along its longer direction. */
function startLine(x: number, y: number, tx: number, ty: number, reach: number): Run[] {
  const upright = Math.abs(tx) >= Math.abs(ty);
  const [along, across] = upright ? [tx, -ty] : [-ty, tx];
  const out: Run[] = [];
  for (let i = -Math.ceil(reach); i < reach; i++) {
    const far = (i + 0.5) / along;
    if (Math.abs(far) > reach) continue;
    const side = Math.round(far * across) - 1;
    out.push(upright ? [x + side, y + i, 2, 1] : [x + i, y + side, 1, 2]);
  }
  return out;
}
