import type { SpriteBatch } from '../render/sprite-batch';
import { DIM, GOLD, INK, PAPER } from './theme';

interface Box { x: number; y: number; w: number; h: number }

/** One box of the name entry. A blank shows as a line to fill in. */
export function drawLetterBox(r: SpriteBatch, b: Box, text: string, scale: number, active: boolean): void {
  r.rect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, active ? GOLD : DIM);
  r.rect(b.x, b.y, b.w, b.h, INK);
  const color = active ? GOLD : PAPER;
  const middle = b.y + b.h / 2;
  if (text.trim()) r.text(text, b.x + b.w / 2, Math.round(middle - 3.5 * scale), color, scale, 'center');
  else r.rect(b.x + b.w * 0.25, Math.round(middle + 3 * scale), b.w * 0.5, scale, color);
}
