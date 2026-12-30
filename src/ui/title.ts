import { textWidth } from '../art/font';
import { WORLD_H, WORLD_W } from '../core/world';
import type { SpriteBatch } from '../render/sprite-batch';
import { STYLE } from '../style';
import { INK, PAPER, TITLE, TITLE_EDGE } from './theme';

const BLUE = STYLE.ui.titleEdge;

/** The name of the game, bobbing up and down. */
export function drawGameTitle(r: SpriteBatch, y: number, time: number): void {
  const top = y + Math.round(Math.sin(time * 2) * 2);
  drawHeading(r, STYLE.title, WORLD_W / 2, top, 6);
  if (!STYLE.police) return;
  const reach = textWidth(STYLE.title, 6) / 2 + 42;
  for (const side of [-1, 1]) r.sprite('badge', WORLD_W / 2 + side * reach, top + 22, 0, 3);
}

export function drawHeading(r: SpriteBatch, text: string, x: number, y: number, scale: number): void {
  r.text(text, x, y, TITLE, scale, 'center', TITLE_EDGE);
}

/** Checks like on a patrol car along the top and bottom of a menu. Only in the police style. */
export function drawMenuTrim(r: SpriteBatch): void {
  if (!STYLE.police) return;
  checks(r, 0, 0, WORLD_W, 3);
  checks(r, 0, WORLD_H - 6, WORLD_W, 3);
}

/** The same, along the bottom of the race display. */
export function drawHudTrim(r: SpriteBatch): void {
  if (STYLE.police) checks(r, 0, 26, WORLD_W, 1);
}

/** Two rows of checks, `size` pixels high and twice as wide. */
function checks(r: SpriteBatch, x: number, y: number, w: number, size: number): void {
  r.rect(x, y, w, size * 2, INK);
  for (let i = 0; i * size * 2 < w; i++) {
    r.rect(x + i * size * 2, y, size * 2, size, i % 2 ? PAPER : BLUE);
    r.rect(x + i * size * 2, y + size, size * 2, size, i % 2 ? BLUE : PAPER);
  }
}
