import { BOUNDS, WORLD_H, WORLD_W } from '../core/world';
import type { Track } from '../track/types';
import type { Ctx } from './canvas';

export function garden(g: Ctx, track: Track, rand: () => number): void {
  const free = (x: number, y: number, r: number) => track.distance[Math.floor(y) * WORLD_W + Math.floor(x)] > track.level.halfWidth + 11 + r;
  const dot = (color: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  for (let i = 0; i < 900; i++) {
    const x = Math.floor(10 + rand() * (WORLD_W - 20));
    const y = Math.floor(38 + rand() * (WORLD_H - 48));
    if (!free(x, y, 0)) continue;
    const kind = rand();
    if (kind < 0.8) {
      dot('#7fbf58', x, y - 2, 1, 2);
      dot('#3c7a3a', x + 1, y - 1, 1, 2);
    } else {
      // Daisies are nearly cart sized: this is a toy race on a real lawn.
      const [petal, eye] = kind < 0.92 ? ['#f6f3e6', '#f2b93b'] : kind < 0.97 ? ['#f7a3c0', '#fff0c0'] : ['#8fb4ff', '#fff0c0'];
      dot('#2f6232', x, y + 1, 5, 5);
      dot(petal, x + 1, y - 1, 3, 5);
      dot(petal, x, y, 5, 3);
      dot(eye, x + 1, y, 3, 3);
    }
  }
}

export function fence(g: Ctx): void {
  const { x0, y0, x1, y1 } = BOUNDS;
  const plank = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = '#a8754a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#c8935f'; g.fillRect(x, y, w, 2);
    g.fillStyle = '#6e4730'; g.fillRect(x, y + h - 1, w, 1);
  };
  g.fillStyle = 'rgba(20,40,20,.35)';
  g.fillRect(x0, y0, x1 - x0, 3);
  g.fillRect(x0, y0, 2, y1 - y0);
  for (let x = 0; x < WORLD_W; x += 40) {
    plank(x, y0 - 6, 39, 6);
    plank(x, y1, 39, 6);
  }
  for (let y = y0; y < y1; y += 40) {
    for (const x of [0, x1]) {
      g.fillStyle = '#a8754a'; g.fillRect(x, y, 6, Math.min(39, y1 - y));
      g.fillStyle = '#c8935f'; g.fillRect(x, y, 2, Math.min(39, y1 - y));
    }
  }
}
