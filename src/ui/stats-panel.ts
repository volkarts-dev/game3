import type { SpriteBatch } from '../render/sprite-batch';
import type { TrackStats } from '../stats/track-stats';
import { DIM, formatTime, GOLD, PANEL, PAPER } from './theme';

/** A toy cart is 20 pixels and about 40 cm long. */
const METRES_PER_PIXEL = 0.02;
const WIDTH = 590;

export function drawStatsPanel(r: SpriteBatch, x: number, y: number, length: number, stats: TrackStats): void {
  const [best] = stats.top;
  const columns: [string, string][] = [
    ['LENGTH', `${(length * METRES_PER_PIXEL).toFixed(1)} M`],
    ['PLAYER BEST', best ? `${formatTime(best.time)} ${best.name}` : '--'],
    ['RACES', `${stats.races}`],
    ['PLAYER WINS', `${stats.playerWins}`],
  ];
  const column = WIDTH / columns.length;
  r.rect(x, y, WIDTH, 32, PANEL);
  columns.forEach(([label, value], i) => {
    const middle = x + column * (i + 0.5);
    r.text(label, middle, y + 6, DIM, 1, 'center');
    r.text(value, middle, y + 18, i === 1 && best ? GOLD : PAPER, 1, 'center');
  });
}
