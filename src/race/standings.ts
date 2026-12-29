import { progress } from './laps';
import type { Race, Racer } from './types';

/** Once the first player is home, the other players get this long to finish. */
export const FINISH_GRACE = 20;
/** Computer drivers still on the track get this long once all players are home. */
const CPU_GRACE = 4;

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

/** The racers the race waits for: the people, or everyone when only the computer drives. */
function awaited(race: Race): Racer[] {
  const people = race.racers.filter((r) => !r.skill);
  return people.length > 0 ? people : race.racers;
}

export const waitingForPlayers = (race: Race) => awaited(race).some((r) => r.finishTime === null);

/** Seconds until the race is closed, or null while no player has finished. */
export function timeLeft(race: Race): number | null {
  const times = awaited(race).map((r) => r.finishTime ?? Infinity);
  const first = Math.min(...times);
  if (first === Infinity) return null;
  const end = waitingForPlayers(race) ? first + FINISH_GRACE : Math.max(...times) + CPU_GRACE;
  return Math.max(0, end - race.time);
}
