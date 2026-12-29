import type { Track } from '../track/types';
import { placeOnGrid, stepCart } from './cart';
import { collideCarts } from './collisions';
import { IDLE, type Controls } from './controls';
import { guide } from './guidance';
import { applyKick, newLaunch, watchPedal } from './kick-start';
import { passGates } from './laps';
import { rank, timeLeft } from './standings';
import type { Race, Racer, Skill } from './types';

export const STEP = 1 / 120;
export const COUNTDOWN = 3;

/**
 * Set up a race. `skills` has an entry for every racer that the computer drives, `names` one for every
 * person who entered a name.
 */
export function createRace(
  track: Track, players: number[], laps: number, skills: (Skill | null)[] = [], names: string[] = [],
): Race {
  const racers = players.map((player, slot): Racer => ({
    player, name: names[slot] ?? '', skill: skills[slot] ?? null, cart: placeOnGrid(track, slot), launch: newLaunch(),
    gates: 0, guidance: 'ok', wrongFor: 0, missedFor: 0, ghost: 0, lapStart: 0, lastLap: null, bestLap: null, finishTime: null, place: slot + 1,
  }));
  return { track, laps, racers, time: -COUNTDOWN, over: false, events: [] };
}

const solid = (r: Racer) => r.ghost === 0 && r.finishTime === null;

export function stepRace(race: Race, controls: Controls[]): void {
  const before = race.time;
  race.time += STEP;
  race.racers.forEach((r, i) => watchPedal(race, r, controls[i]?.throttle ?? 0));
  if (race.time < 0) {
    const left = Math.ceil(-race.time);
    if (Math.ceil(-before) !== left || before === -COUNTDOWN) race.events.push({ type: 'light', left });
    return;
  }
  if (before < 0) race.events.push({ type: 'go' });

  race.racers.forEach((r, i) => {
    r.cart.hit = 0;
    const input = r.finishTime !== null ? { ...IDLE, brake: r.cart.forward > 8 ? 0.35 : 0 } : controls[i] ?? IDLE;
    applyKick(r, STEP);
    stepCart(r.cart, input, race.track, STEP);
    r.ghost = Math.max(0, r.ghost - STEP);
  });
  for (let i = 0; i < race.racers.length; i++) {
    for (let j = i + 1; j < race.racers.length; j++) {
      const a = race.racers[i];
      const b = race.racers[j];
      // A cart that is home must not block the ones still racing.
      if (solid(a) && solid(b)) collideCarts(a.cart, b.cart);
    }
  }
  for (const r of race.racers) {
    if (r.finishTime !== null) continue;
    passGates(race, r);
    guide(race, r, STEP);
  }
  rank(race);
  checkOver(race);
}

function checkOver(race: Race): void {
  if (race.over) return;
  const left = timeLeft(race);
  if (race.racers.every((r) => r.finishTime !== null) || left === 0) {
    race.over = true;
    race.events.push({ type: 'over' });
  }
}
