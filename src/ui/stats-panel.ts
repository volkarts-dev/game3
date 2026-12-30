import { textWidth } from '../art/font';
import type { SpriteBatch } from '../render/sprite-batch';
import { lapRecord, type LapEntry, type TrackStats } from '../stats/track-stats';
import { drawAiBadge } from './ai-badge';
import { DIM, formatTime, GOLD, PANEL, PAPER } from './theme';

/** A toy cart is 20 pixels and about 40 cm long. */
const METRES_PER_PIXEL = 0.02;
const COLUMN = 118;

export function drawStatsPanel(r: SpriteBatch, x: number, y: number, length: number, stats: TrackStats): void {
  const lap = (e: LapEntry | null | undefined) => (e ? `${formatTime(e.time)} ${e.name}` : '--');
  const record = lapRecord(stats);
  const columns: [string, string][] = [
    ['LENGTH', `${(length * METRES_PER_PIXEL).toFixed(1)} M`],
    ['LAP RECORD', lap(record)],
    ['PLAYER BEST', lap(stats.top[0])],
    ['RACES', `${stats.races}`],
    ['PLAYER WINS', `${stats.playerWins}`],
  ];
  r.rect(x, y, COLUMN * columns.length, 32, PANEL);
  columns.forEach(([label, value], i) => {
    const middle = x + COLUMN * (i + 0.5);
    r.text(label, middle, y + 6, DIM, 1, 'center');
    r.text(value, middle, y + 18, i === 1 && record ? GOLD : PAPER, 1, 'center');
    if (i === 1 && record?.computer) drawAiBadge(r, Math.round(middle + textWidth(value) / 2) + 4, y + 18);
  });
}
