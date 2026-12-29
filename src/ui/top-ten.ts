import type { SpriteBatch } from '../render/sprite-batch';
import { TOP, type LapEntry } from '../stats/track-stats';
import { DIM, formatTime, GOLD, INK, PANEL, PAPER } from './theme';

const ROW = 18;

/** The ten best laps on a track. Computer drivers are dimmed and marked. */
export function drawTopTen(r: SpriteBatch, x: number, y: number, w: number, h: number, top: LapEntry[]): void {
  r.rect(x - 2, y - 2, w + 4, h + 4, INK);
  r.rect(x, y, w, h, PANEL);
  r.text('TOP TEN LAPS', x + w / 2, y + 9, GOLD, 1, 'center');
  for (let i = 0; i < TOP; i++) {
    const entry = top[i];
    const line = y + 28 + i * ROW;
    const color = !entry || entry.computer ? DIM : PAPER;
    if (i % 2 === 0) r.rect(x + 4, line - 5, w - 8, ROW - 1, INK, 0.5);
    r.text(`${i + 1}`, x + 22, line, i === 0 && entry ? GOLD : DIM, 1, 'right');
    r.text(entry?.name ?? '---', x + 36, line, color);
    if (entry?.computer) {
      r.rect(x + 58, line - 2, 15, 11, DIM);
      r.text('AI', x + 60, line, INK);
    }
    r.text(entry ? formatTime(entry.time) : '--', x + w - 12, line, color, 1, 'right');
  }
}
