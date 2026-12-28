import { collideCarts, IDLE, placeOnGrid, stepCart, type Cart, type Controls } from './cart';
import type { Track } from './track';

export const STEP = 1 / 120;
export const COUNTDOWN = 3;
/** Once the winner is home, the others get this long to finish. */
export const FINISH_GRACE = 20;
/** Seconds off the course (gates skipped) before the cart is put back on the track. */
export const RESCUE_AFTER = 3;

const WRONG_WAY_AFTER = 0.4;

export type Guidance = 'ok' | 'wrong-way' | 'missed-gate';

export interface Racer {
  player: number;
  cart: Cart;
  /** Gates passed in order since the start. Gate 0 is the start line. */
  gates: number;
  guidance: Guidance;
  wrongFor: number;
  missedFor: number;
  /** Seconds of blinking left after a rescue. */
  ghost: number;
  lapStart: number;
  lastLap: number | null;
  bestLap: number | null;
  finishTime: number | null;
  /** 1 = first */
  place: number;
}

export type RaceEvent =
  | { type: 'light'; left: number }
  | { type: 'go' }
  | { type: 'lap'; racer: Racer; final: boolean }
  | { type: 'finish'; racer: Racer }
  | { type: 'wrong-way'; racer: Racer }
  | { type: 'rescue'; racer: Racer }
  | { type: 'over' };

export interface Race {
  track: Track;
  laps: number;
  racers: Racer[];
  /** Negative during the countdown. */
  time: number;
  over: boolean;
  events: RaceEvent[];
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

export function createRace(track: Track, players: number[], laps: number): Race {
  const racers = players.map((player, slot): Racer => ({
    player, cart: placeOnGrid(track, slot), gates: 0, guidance: 'ok', wrongFor: 0, missedFor: 0,
    ghost: 0, lapStart: 0, lastLap: null, bestLap: null, finishTime: null, place: slot + 1,
  }));
  return { track, laps, racers, time: -COUNTDOWN, over: false, events: [] };
}

export function currentLap(race: Race, r: Racer): number {
  return Math.min(race.laps, Math.max(1, Math.floor((r.gates - 1) / race.track.gates) + 1));
}

/** Distance driven past the last gate this racer passed, in [-L/4, 3L/4). */
function pastLastGate(race: Race, r: Racer): number {
  const { length, gateLength, step } = race.track;
  const s = r.cart.sample * step;
  return mod(s - (r.gates - 1) * gateLength + length / 4, length) - length / 4;
}

function progress(race: Race, r: Racer): number {
  const past = pastLastGate(race, r);
  const { gateLength } = race.track;
  // Someone who cut the course gets no credit for the skipped part.
  return r.gates * gateLength + (past > 2 * gateLength ? 0 : past);
}

export function stepRace(race: Race, controls: Controls[]): void {
  const before = race.time;
  race.time += STEP;
  if (race.time < 0) {
    const left = Math.ceil(-race.time);
    if (Math.ceil(-before) !== left || before === -COUNTDOWN) race.events.push({ type: 'light', left });
    return;
  }
  if (before < 0) race.events.push({ type: 'go' });

  race.racers.forEach((r, i) => {
    r.cart.hit = 0;
    const input = r.finishTime !== null ? { ...IDLE, brake: r.cart.forward > 8 ? 0.35 : 0 } : controls[i] ?? IDLE;
    stepCart(r.cart, input, race.track, STEP);
    r.ghost = Math.max(0, r.ghost - STEP);
  });
  for (let i = 0; i < race.racers.length; i++) {
    for (let j = i + 1; j < race.racers.length; j++) {
      const a = race.racers[i];
      const b = race.racers[j];
      if (a.ghost === 0 && b.ghost === 0) collideCarts(a.cart, b.cart);
    }
  }
  for (const r of race.racers) {
    if (r.finishTime !== null) continue;
    passGates(race, r);
    guide(race, r);
  }
  rank(race);
  checkOver(race);
}

function passGates(race: Race, r: Racer): void {
  const { gateLength } = race.track;
  const past = pastLastGate(race, r);
  if (past < gateLength || past >= 2 * gateLength) return;
  r.gates++;
  if ((r.gates - 1) % race.track.gates !== 0) return;
  if (r.gates === 1) {
    r.lapStart = race.time;
    return;
  }
  r.lastLap = race.time - r.lapStart;
  r.bestLap = Math.min(r.bestLap ?? Infinity, r.lastLap);
  r.lapStart = race.time;
  const done = (r.gates - 1) / race.track.gates;
  if (done === race.laps) {
    r.finishTime = race.time;
    r.guidance = 'ok';
    race.events.push({ type: 'finish', racer: r });
  } else {
    race.events.push({ type: 'lap', racer: r, final: done === race.laps - 1 });
  }
}

function guide(race: Race, r: Racer): void {
  const { cart } = r;
  const p = race.track.samples[cart.sample];
  const facing = Math.cos(cart.angle) * p.tx + Math.sin(cart.angle) * p.ty;
  const moving = cart.vx * p.tx + cart.vy * p.ty;
  const past = pastLastGate(race, r);

  // Backing out of a tyre stack with the nose the right way round is not wrong-way driving.
  const backwards = facing < -0.3 && moving < 10;
  if (backwards) r.wrongFor += STEP;
  else if (facing > 0 || moving > 20) r.wrongFor = 0;

  const missed = past > 2 * race.track.gateLength;
  r.missedFor = missed ? r.missedFor + STEP : 0;
  if (r.missedFor > RESCUE_AFTER) {
    rescue(race, r);
    return;
  }

  const was = r.guidance;
  r.guidance = r.wrongFor > WRONG_WAY_AFTER ? 'wrong-way' : missed ? 'missed-gate' : 'ok';
  if (r.guidance !== 'ok' && was === 'ok') race.events.push({ type: 'wrong-way', racer: r });
}

/** The gate the racer has to drive through next. */
export function nextGate(race: Race, r: Racer) {
  const { samples, gateLength, step } = race.track;
  return samples[mod(Math.round((r.gates * gateLength) / step), samples.length)];
}

function rescue(race: Race, r: Racer): void {
  const { samples, gateLength, step } = race.track;
  const i = mod(Math.round(((r.gates - 1) * gateLength) / step) + 4, samples.length);
  const p = samples[i];
  Object.assign(r.cart, {
    x: p.x, y: p.y, vx: 0, vy: 0, spin: 0, forward: 0, slip: 0,
    angle: Math.atan2(p.ty, p.tx), sample: i,
  });
  r.guidance = 'ok';
  r.wrongFor = 0;
  r.missedFor = 0;
  r.ghost = 2;
  race.events.push({ type: 'rescue', racer: r });
}

export function standings(race: Race): Racer[] {
  return [...race.racers].sort((a, b) => {
    if (a.finishTime !== null || b.finishTime !== null) {
      return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    }
    return progress(race, b) - progress(race, a);
  });
}

function rank(race: Race): void {
  standings(race).forEach((r, i) => { r.place = i + 1; });
}

/** Seconds until the race is closed, or null while nobody has finished. */
export function timeLeft(race: Race): number | null {
  const first = Math.min(...race.racers.map((r) => r.finishTime ?? Infinity));
  return first === Infinity ? null : Math.max(0, first + FINISH_GRACE - race.time);
}

function checkOver(race: Race): void {
  if (race.over) return;
  const left = timeLeft(race);
  if (race.racers.every((r) => r.finishTime !== null) || left === 0) {
    race.over = true;
    race.events.push({ type: 'over' });
  }
}
