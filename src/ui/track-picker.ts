import type { RGB } from '../art/palette';
import { WORLD_H, WORLD_W } from '../core/world';
import { drawButton, inside, PICKER_BACK, PICKER_LAPS, type Spot } from './buttons';
import type { SpriteBatch } from '../render/sprite-batch';
import { trackName } from '../style';
import type { TrackStats } from '../stats/track-stats';
import { buildCentreline } from '../track/centreline';
import { LEVELS } from '../track/levels';
import { drawDifficultyBar, drawDifficultyButton } from './difficulty-bar';
import { drawStatsPanel } from './stats-panel';
import { buildTrackMap, type Run } from './track-map';
import { drawTopTen } from './top-ten';
import { ALERT, blink, DIM, GOLD, INK, PANEL, PAPER, SELECTED } from './theme';
import { drawHeading, drawMenuTrim } from './title';

export const MAP_COLUMNS = 4;

const LINES = LEVELS.map(buildCentreline);

const MAPS = LINES.map((line, i) => buildTrackMap(line, LEVELS[i]));

const CARD_W = 108;
const CARD_H = 100;
const LEFT = 25;
const TOP_TEN_W = 130;

function card(i: number) {
  return {
    x: LEFT + (i % MAP_COLUMNS) * (CARD_W + 6), y: 76 + Math.floor(i / MAP_COLUMNS) * (CARD_H + 14),
    w: CARD_W, h: CARD_H,
  };
}

/** Index of the track card at a point, or -1. */
export const trackAt = (p: Spot) => LEVELS.findIndex((_, i) => inside(card(i), p));

export interface PickerState {
  track: number;
  /** The difficulty is highlighted instead of the track. */
  onDifficulty: boolean;
  difficulty: number;
  laps: number;
  stats: TrackStats;
  touch: boolean;
}

export function drawTrackPicker(r: SpriteBatch, state: PickerState, time: number): void {
  const { track: selected, onDifficulty, difficulty, laps, stats, touch } = state;
  r.rect(0, 0, WORLD_W, WORLD_H, INK, 0.55);
  drawMenuTrim(r);
  MAPS.forEach((map, i) => {
    const { x, y, w, h } = card(i);
    const on = i === selected;
    r.rect(x - 2, y - 2, w + 4, h + 4, on ? (onDifficulty ? DIM : blink(time, 0.9) ? GOLD : PAPER) : INK);
    r.rect(x, y, w, h, on ? SELECTED : PANEL);
    const ox = x + 3;
    const oy = y + 18;
    const paint = (runs: Run[], color: RGB) => { for (const [dx, dy, rw, rh] of runs) r.rect(ox + dx, oy + dy, rw, rh, color); };
    paint(map.outline, INK);
    paint(map.road, on ? PAPER : DIM);
    paint(map.start, ALERT);
    const lead = map.lap[Math.floor((time * 12) % map.lap.length)];
    if (on) r.rect(ox + lead[0] - 3, oy + lead[1] - 3, 6, 6, ALERT);
    r.text(trackName(LEVELS[i]), x + w / 2, y + h - 12, on ? GOLD : PAPER, 1, 'center');
  });
  drawTopTen(r, WORLD_W - LEFT - TOP_TEN_W, 76, TOP_TEN_W, 2 * CARD_H + 14, stats.top);
  drawStatsPanel(r, LEFT, 298, LINES[selected].length, stats);
  const lapText = `${laps} LAP${laps > 1 ? 'S' : ''}`;
  if (touch) {
    drawHeading(r, 'PICK A TRACK', 252, 26, 3);
    drawButton(r, PICKER_BACK);
    drawDifficultyButton(r, difficulty, onDifficulty);
    drawButton(r, PICKER_LAPS, lapText);
    r.text('TAP TO SELECT, TAP AGAIN TO RACE', WORLD_W / 2, 338, GOLD, 2, 'center', INK);
    return;
  }
  drawHeading(r, 'PICK A TRACK', WORLD_W / 2, 10, 4);
  drawDifficultyBar(r, difficulty, onDifficulty, time);
  r.text(lapText, 615, 49, PAPER, 2, 'right');
  r.text('STEER: CHOOSE   ENTER / START / PAD A: RACE!   ESC / PAD B: BACK', WORLD_W / 2, 341, GOLD, 1, 'center', INK);
}
