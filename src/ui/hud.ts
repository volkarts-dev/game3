import { PLAYER_COLORS } from '../art/palette';
import { WORLD_W } from '../core/world';
import { currentLap } from '../race/laps';
import { timeLeft } from '../race/standings';
import type { Race, Racer } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawGuideBubble } from '../scene/guidance-view';
import { ALERT, blink, DIM, formatTime, GOLD, INK, PANEL, PAPER, PLACES } from './theme';

const PANEL_WIDTH = WORLD_W / 4;

export function drawHud(r: SpriteBatch, race: Race, time: number): void {
  r.rect(0, 0, WORLD_W, 28, INK);
  race.racers.forEach((racer, i) => racerPanel(r, race, racer, i, time));
  for (const racer of race.racers) if (racer.guidance !== 'ok') drawGuideBubble(r, race, racer, time);

  if (race.time < 0) countdown(r, race);
  else if (race.time < 1) r.text('GO!', WORLD_W / 2, 170, [120, 240, 110], 5, 'center', INK);
  const closing = timeLeft(race);
  if (closing !== null && !race.over) r.text(`${Math.ceil(closing)}`, WORLD_W / 2, 326, GOLD, 3, 'center', INK);
}

function racerPanel(r: SpriteBatch, race: Race, racer: Racer, i: number, time: number): void {
  const x = Math.round((WORLD_W - PANEL_WIDTH * race.racers.length) / 2 + i * PANEL_WIDTH);
  const color = PLAYER_COLORS[racer.player];
  const lost = racer.guidance !== 'ok';
  const flash = lost && blink(time);
  r.rect(x + 2, 2, PANEL_WIDTH - 4, 24, flash ? ALERT : PANEL);
  r.rect(x + 2, 2, 22, 24, color.main);
  r.rect(x + 2, 24, 22, 2, color.dark);
  r.text(`P${racer.player + 1}`, x + 8, 10, INK);
  if (lost) {
    r.text(racer.guidance === 'wrong-way' ? 'WRONG WAY!' : 'BACK TO TRACK', x + 30, 10, PAPER);
    return;
  }
  r.text(PLACES[racer.place - 1], x + 30, 5, racer.place === 1 ? GOLD : PAPER);
  if (racer.finishTime !== null) {
    r.text(`FINISH ${formatTime(racer.finishTime)}`, x + 56, 5, PAPER);
  } else {
    r.text(`LAP ${currentLap(race, racer)}/${race.laps}`, x + 56, 5, PAPER);
  }
  const last = racer.lastLap === null ? '--' : formatTime(racer.lastLap);
  const best = racer.bestLap === null ? '--' : formatTime(racer.bestLap);
  r.text(`${last}`, x + 30, 16, DIM);
  r.text(`BEST ${best}`, x + 74, 16, DIM);
}

function countdown(r: SpriteBatch, race: Race): void {
  for (const racer of race.racers) {
    r.text(`P${racer.player + 1}`, racer.cart.x, racer.cart.y - 30, PLAYER_COLORS[racer.player].light, 1, 'center', INK);
  }
  r.text(race.track.level.name, WORLD_W / 2, 150, GOLD, 2, 'center', INK);
  const left = Math.ceil(-race.time);
  r.rect(WORLD_W / 2 - 42, 172, 84, 32, INK);
  for (let i = 0; i < 3; i++) r.rect(WORLD_W / 2 - 34 + i * 25, 179, 18, 18, i < 4 - left ? ALERT : [70, 30, 36]);
}
