import { WORLD_H, WORLD_W } from '../core/world';
import type { Sample } from './types';

export const FIELD_REACH = 60;

/** For every pixel, the distance to the centreline and the nearest sample. Makes surface checks a lookup. */
export function buildDistanceField(samples: Sample[]) {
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
  return { distance, nearest };
}
