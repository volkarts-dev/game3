import { BOUNDS, WORLD_H, WORLD_W } from '../core/world';
import { drawButton, inside, PICKER_BACK, PICKER_LAPS, type Spot } from './buttons';
import type { SpriteBatch } from '../render/sprite-batch';
import { buildCentreline } from '../track/centreline';
import { LEVELS } from '../track/levels';
import { ALERT, blink, DIM, GOLD, INK, PANEL, PAPER } from './theme';

const MAP_SCALE = 0.2;
export const MAP_COLUMNS = 4;

/** Dots for the small track maps, relative to the map's corner. */
const MAPS = LEVELS.map((level) => {
  const { samples, step } = buildCentreline(level);
  const every = Math.max(1, Math.round(11 / step));
  return samples.filter((_, i) => i % every === 0)
    .map((p) => [Math.round(p.x * MAP_SCALE), Math.round((p.y - BOUNDS.y0) * MAP_SCALE)]);
});

const CARD_W = 140;
const CARD_H = 100;

function card(i: number) {
  const left = (WORLD_W - CARD_W * MAP_COLUMNS - 10 * (MAP_COLUMNS - 1)) / 2;
  return {
    x: left + (i % MAP_COLUMNS) * (CARD_W + 10), y: 76 + Math.floor(i / MAP_COLUMNS) * (CARD_H + 14),
    w: CARD_W, h: CARD_H,
  };
}

/** Index of the track card at a point, or -1. */
export const trackAt = (p: Spot) => LEVELS.findIndex((_, i) => inside(card(i), p));

export function drawTrackPicker(r: SpriteBatch, selected: number, laps: number, touch: boolean, time: number): void {
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.55);
  r.text('PICK A TRACK', WORLD_W / 2, 22, GOLD, 4, 'center', [120, 40, 40]);
  MAPS.forEach((dots, i) => {
    const { x, y, w, h } = card(i);
    const on = i === selected;
    r.rect(x - 2, y - 2, w + 4, h + 4, on ? (blink(time, 0.9) ? GOLD : PAPER) : INK);
    r.rect(x, y, w, h, on ? [52, 96, 52] : PANEL);
    const ox = x + 6;
    const oy = y + 10;
    const thick = Math.round(LEVELS[i].halfWidth * 2 * MAP_SCALE) - 2;
    for (const [dx, dy] of dots) r.rect(ox + dx - thick / 2 - 1, oy + dy - thick / 2 - 1, thick + 2, thick + 2, INK);
    for (const [dx, dy] of dots) r.rect(ox + dx - thick / 2, oy + dy - thick / 2, thick, thick, on ? PAPER : DIM);
    const lead = dots[Math.floor((time * 12) % dots.length)];
    r.rect(ox + dots[0][0] - 1, oy + dots[0][1] - thick / 2 - 1, 2, thick + 2, ALERT);
    if (on) r.rect(ox + lead[0] - 3, oy + lead[1] - 3, 6, 6, ALERT);
    r.text(LEVELS[i].name, x + w / 2, y + h - 12, on ? GOLD : PAPER, 1, 'center');
  });
  const lapText = `${laps} LAP${laps > 1 ? 'S' : ''}`;
  if (touch) {
    drawButton(r, PICKER_BACK);
    drawButton(r, PICKER_LAPS, lapText);
    r.text('TAP A TRACK TO RACE', WORLD_W / 2, 314, GOLD, 2, 'center', INK);
    return;
  }
  r.text(lapText, WORLD_W / 2, 304, PAPER, 1, 'center');
  r.text('STEER: CHOOSE   ENTER / START / PAD A: RACE!   ESC / PAD B: BACK', WORLD_W / 2, 322, GOLD, 1, 'center', INK);
}
