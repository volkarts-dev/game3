import { PLAYER_COLORS } from '../art/palette';
import { WORLD_H, WORLD_W } from '../core/world';
import { racerName } from '../race/names';
import { standings } from '../race/standings';
import type { Race } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawCartStack } from '../scene/cart-view';
import type { Milestone } from '../stats/track-stats';
import { AGAIN, drawButton, TRACKS } from './buttons';
import { blink, DIM, formatTime, GOLD, INK, PANEL, PAPER, place } from './theme';

export interface ResultsState {
  milestone: Milestone;
  touch: boolean;
  /** Leave room for the name cards below. */
  cards: boolean;
  /** Someone still enters a name, so nobody can go on. */
  waiting: boolean;
}

/** Where the name cards go below the results. */
export const CARDS_TOP = 236;

export function drawResults(r: SpriteBatch, race: Race, { milestone, touch, cards, waiting }: ResultsState, time: number): void {
  const list = standings(race);
  const h = 78 + list.length * 24;
  const y = cards ? 34 : Math.round((WORLD_H - h) / 2) + 10;
  r.rect(130, y - 2, 380, h + 4, GOLD);
  r.rect(132, y, 376, h, INK);
  const winner = list[0];
  r.text(list.length > 1 ? `${racerName(winner)}${winner.skill || winner.name ? '' : ` ${PLAYER_COLORS[winner.player].name}`} WINS!` : 'FINISHED!', WORLD_W / 2, y + 12, PLAYER_COLORS[winner.player].light, 3, 'center');
  const best = Math.min(...list.map((x) => x.bestLap ?? Infinity));
  list.forEach((racer, i) => {
    const top = y + 46 + i * 24;
    r.rect(140, top, 360, 20, PANEL);
    r.rect(140, top, 4, 20, PLAYER_COLORS[racer.player].main);
    r.text(place(i), 152, top + 7, i === 0 ? GOLD : PAPER);
    drawCartStack(r, racer.player, 196, top + 13, 0, 1, time);
    r.text(racerName(racer), 216, top + 7, PAPER);
    if (racer.skill) r.text(racer.skill.level, 342, top + 7, DIM);
    r.text(racer.finishTime === null ? (racer.skill ? 'STILL RACING' : 'NOT FINISHED') : formatTime(racer.finishTime), 246, top + 7, PAPER);
    if (racer.bestLap !== null) {
      r.text(`BEST LAP ${formatTime(racer.bestLap)}`, 492, top + 7, racer.bestLap === best ? GOLD : DIM, 1, 'right');
    }
  });
  if (milestone) {
    r.text(milestone === 'record' ? 'NEW LAP RECORD!' : 'NEW PLAYER BEST LAP!', WORLD_W / 2, y + h - 30, GOLD, 1, 'center');
  }
  if (waiting) {
    if (blink(time, 1)) r.text('TOP TEN! ENTER YOUR NAME', WORLD_W / 2, 214, GOLD, 2, 'center', INK);
  } else if (touch) {
    drawButton(r, AGAIN);
    drawButton(r, TRACKS);
  } else if (blink(time, 1)) r.text('ENTER / START: AGAIN    ESC / SELECT: TRACKS', WORLD_W / 2, y + h - 18, PAPER, 1, 'center');
}
