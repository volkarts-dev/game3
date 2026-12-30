import { PLAYER_COLORS } from '../art/palette';
import { WORLD_W } from '../core/world';
import { racerName } from '../race/names';
import { currentLap } from '../race/laps';
import { timeLeft, waitingForPlayers } from '../race/standings';
import type { Race, Racer } from '../race/types';
import type { SpriteBatch } from '../render/sprite-batch';
import { drawGuideBubble, needsHelp } from '../scene/guidance-view';
import { trackName } from '../style';
import { AI_BADGE_W, drawAiBadge } from './ai-badge';
import { ALERT, blink, DIM, formatTime, GOLD, INK, PANEL, PAPER, place } from './theme';
import { drawHudTrim } from './title';

/** Room on the right for the pause button on touch screens. */
const PAUSE_ROOM = 64;
/** Until this many seconds into the race, the display says how the start went. */
const NEWS = 1.4;

/** `topTen` has the racers whose best lap is a top ten time. */
export function drawHud(r: SpriteBatch, race: Race, topTen: Set<Racer>, touch: boolean, time: number): void {
  const width = (WORLD_W - (touch ? PAUSE_ROOM : 0)) / race.racers.length;
  r.rect(0, 0, WORLD_W, 28, INK);
  drawHudTrim(r);
  race.racers.forEach((racer, i) => racerPanel(r, race, racer, topTen.has(racer), i * width, width, time));
  for (const racer of race.racers) if (needsHelp(racer)) drawGuideBubble(r, race, racer, time);

  if (race.time < 0) countdown(r, race, touch);
  else if (race.time < 1) r.text('GO!', WORLD_W / 2, 170, [120, 240, 110], 5, 'center', INK);
  for (const { launch, cart } of race.racers) {
    if (launch.tried === 'kick' && race.time > 0 && race.time < NEWS) r.text('KICK!', cart.x, cart.y - 26, GOLD, 1, 'center', INK);
  }
  const closing = timeLeft(race);
  if (closing !== null && !race.over && waitingForPlayers(race)) r.text(`${Math.ceil(closing)}`, WORLD_W / 2, 326, GOLD, 3, 'center', INK);
}

function racerPanel(r: SpriteBatch, race: Race, racer: Racer, topTen: boolean, x: number, width: number, time: number): void {
  const color = PLAYER_COLORS[racer.player];
  const lost = needsHelp(racer);
  const flash = lost && blink(time);
  r.rect(x + 2, 2, width - 4, 24, flash ? ALERT : PANEL);
  r.rect(x + 2, 2, 22, 24, color.main);
  r.rect(x + 2, 24, 22, 2, color.dark);
  r.text(racerName(racer), x + 13, racer.skill ? 6 : 10, INK, 1, 'center');
  if (racer.skill) drawAiBadge(r, Math.round(x + 13 - AI_BADGE_W / 2), 15);
  if (lost) {
    r.text(racer.guidance === 'wrong-way' ? 'WRONG WAY!' : 'BACK TO TRACK', x + 30, 10, PAPER);
    return;
  }
  r.text(place(racer.place - 1), x + 30, 5, racer.place === 1 ? GOLD : PAPER);
  if (racer.finishTime !== null) {
    r.text(`FINISH ${formatTime(racer.finishTime)}`, x + 56, 5, PAPER);
  } else {
    r.text(`LAP ${currentLap(race, racer)}/${race.laps}`, x + 56, 5, PAPER);
  }
  if (racer.launch.tried && race.time < NEWS) {
    const early = racer.launch.tried === 'early';
    r.text(early ? 'TOO EARLY' : 'KICK START!', x + 30, 16, early ? ALERT : GOLD);
    return;
  }
  const last = racer.lastLap === null ? '--' : formatTime(racer.lastLap);
  const best = racer.bestLap === null ? '--' : formatTime(racer.bestLap);
  r.text(`${last}`, x + 30, 16, DIM);
  const text = `BEST ${best}`;
  if (topTen) r.rect(x + 72, 14, text.length * 6 + 3, 11, GOLD);
  r.text(text, x + 74, 16, topTen ? INK : DIM);
}

function countdown(r: SpriteBatch, race: Race, touch: boolean): void {
  for (const racer of race.racers) {
    r.text(racerName(racer), racer.cart.x, racer.cart.y - 30, PLAYER_COLORS[racer.player].light, 1, 'center', INK);
  }
  r.text(trackName(race.track.level), WORLD_W / 2, 150, GOLD, 2, 'center', INK);
  const left = Math.ceil(-race.time);
  r.rect(WORLD_W / 2 - 42, 172, 84, 32, INK);
  for (let i = 0; i < 3; i++) r.rect(WORLD_W / 2 - 34 + i * 25, 179, 18, 18, i < 4 - left ? ALERT : [70, 30, 36]);
  r.text(`${touch ? 'DRAG' : 'ACCELERATE'} EXACTLY ON GO FOR A KICK START`, WORLD_W / 2, 214, PAPER, 1, 'center', INK);
}
