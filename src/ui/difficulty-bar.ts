import { WORLD_W } from '../core/world';
import { DIFFICULTIES } from '../race/difficulty';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawButton, PICKER_DIFFICULTY } from './buttons';
import { blink, DIM, GOLD, INK, PANEL, PAPER, SELECTED } from './theme';

const W = 290;
const BAR = { x: (WORLD_W - W) / 2, y: 46, w: W, h: 20 };

/** The difficulty on the track picker, for keys and gamepads. */
export function drawDifficultyBar(r: SpriteBatch, difficulty: number, on: boolean, time: number): void {
  const { x, y, w, h } = BAR;
  r.rect(x - 2, y - 2, w + 4, h + 4, on ? (blink(time, 0.9) ? GOLD : PAPER) : INK);
  r.rect(x, y, w, h, on ? SELECTED : PANEL);
  const color = on ? GOLD : PAPER;
  r.text(on ? '←' : '↑', x + 8, y + 7, color);
  if (on) r.text('→', x + w - 8, y + 7, color, 1, 'right');
  r.text('DIFFICULTY', x + 24, y + 7, color);
  DIFFICULTIES.forEach((_, i) => {
    r.rect(x + 98 + i * 13, y + 5, 10, 10, INK);
    r.rect(x + 99 + i * 13, y + 6, 8, 8, i <= difficulty ? GOLD : DIM);
  });
  r.text(DIFFICULTIES[difficulty].name, x + 220, y + 3, color, 2, 'center');
}

/** The same as a button for fingers. */
export function drawDifficultyButton(r: SpriteBatch, difficulty: number, on: boolean): void {
  const b = PICKER_DIFFICULTY;
  drawButton(r, b, '');
  r.text(on ? '← DIFFICULTY →' : 'DIFFICULTY', b.x + b.w / 2, b.y + 8, DIM, 1, 'center');
  r.text(DIFFICULTIES[difficulty].name, b.x + b.w / 2, b.y + 22, PAPER, 2, 'center');
}
