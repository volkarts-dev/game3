import { progress } from './laps';
import type { Race, Racer } from './types';

/** Once the winner is home, the others get this long to finish. */
export const FINISH_GRACE = 20;

export function standings(race: Race): Racer[] {
  return [...race.racers].sort((a, b) => {
    if (a.finishTime !== null || b.finishTime !== null) {
      return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    }
    return progress(race, b) - progress(race, a);
  });
}

export function rank(race: Race): void {
  standings(race).forEach((r, i) => { r.place = i + 1; });
}

/** Seconds until the race is closed, or null while nobody has finished. */
export function timeLeft(race: Race): number | null {
  const first = Math.min(...race.racers.map((r) => r.finishTime ?? Infinity));
  return first === Infinity ? null : Math.max(0, first + FINISH_GRACE - race.time);
}
