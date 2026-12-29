import type { SpriteBatch } from '../render/sprite-batch';
import { DIM, INK } from './theme';

export const AI_BADGE_W = 15;

/** Tells computer drivers from people, who could have entered the same name. */
export function drawAiBadge(r: SpriteBatch, x: number, y: number): void {
  r.rect(x, y, AI_BADGE_W, 11, DIM);
  r.text('AI', x + 2, y + 2, INK);
}
