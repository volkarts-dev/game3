import { mod } from '../core/math';
import type { Race, Racer } from './types';

export function currentLap(race: Race, r: Racer): number {
  return Math.min(race.laps, Math.max(1, Math.floor((r.gates - 1) / race.track.gates) + 1));
}

/** Distance driven past the last gate this racer passed, in [-L/4, 3L/4). */
export function pastLastGate(race: Race, r: Racer): number {
  const { length, gateLength, step } = race.track;
  const s = r.cart.sample * step;
  return mod(s - (r.gates - 1) * gateLength + length / 4, length) - length / 4;
}

export function progress(race: Race, r: Racer): number {
  const past = pastLastGate(race, r);
  const { gateLength } = race.track;
  // Someone who cut the course gets no credit for the skipped part.
  return r.gates * gateLength + (past > 2 * gateLength ? 0 : past);
}

/** The gate the racer has to drive through next. */
export function nextGate(race: Race, r: Racer) {
  const { samples, gateLength, step } = race.track;
  return samples[mod(Math.round((r.gates * gateLength) / step), samples.length)];
}

export function passGates(race: Race, r: Racer): void {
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
