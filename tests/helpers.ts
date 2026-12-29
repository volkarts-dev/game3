import type { Controls } from '../src/race/controls';
import { STEP, stepRace } from '../src/race/race';
import type { Race } from '../src/race/types';

/** Step a race until `until` holds. Returns false when the time ran out first. */
export function run(race: Race, seconds: number, drive: (i: number) => Controls, until?: () => boolean) {
  for (let t = 0; t < seconds; t += STEP) {
    stepRace(race, race.racers.map((_, i) => drive(i)));
    if (until?.()) return true;
  }
  return false;
}
