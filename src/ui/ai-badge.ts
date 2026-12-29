import type { SpriteBatch } from '../render/sprite-batch';
import { DIM, INK } from './theme';

/** Smaller than the font can write. */
const PIXELS = [
  '.#..#',
  '#.#.#',
  '###.#',
  '#.#.#',
  '#.#.#',
];

export const AI_BADGE_W = PIXELS[0].length + 2;

/** Tells computer drivers from people, who could have entered the same name. */
export function drawAiBadge(r: SpriteBatch, x: number, y: number): void {
  r.rect(x, y, AI_BADGE_W, PIXELS.length + 2, DIM);
  PIXELS.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) if (row[dx] === '#') r.rect(x + 1 + dx, y + 1 + dy, 1, 1, INK);
  });
}
