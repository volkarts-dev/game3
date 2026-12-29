import { WORLD_H, WORLD_W } from '../core/world';

export function smoothNoise(rand: () => number, cell: number): (x: number, y: number) => number {
  const w = Math.ceil(WORLD_W / cell) + 2;
  const h = Math.ceil(WORLD_H / cell) + 2;
  const grid = Array.from({ length: w * h }, rand);
  return (x, y) => {
    const gx = x / cell;
    const gy = y / cell;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const s = (t: number) => t * t * (3 - 2 * t);
    const fx = s(gx - ix);
    const fy = s(gy - iy);
    const v = (a: number, b: number) => grid[b * w + a];
    return (v(ix, iy) * (1 - fx) + v(ix + 1, iy) * fx) * (1 - fy)
      + (v(ix, iy + 1) * (1 - fx) + v(ix + 1, iy + 1) * fx) * fy;
  };
}
