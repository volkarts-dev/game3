import type { Cart } from '../src/race/cart';
import type { Controls } from '../src/race/controls';
import { STEP, stepRace } from '../src/race/race';
import type { Race } from '../src/race/types';
import type { Track } from '../src/track/types';

/** Step a race until `until` holds. Returns false when the time ran out first. */
export function run(race: Race, seconds: number, drive: (i: number) => Controls, until?: () => boolean) {
  for (let t = 0; t < seconds; t += STEP) {
    stepRace(race, race.racers.map((_, i) => drive(i)));
    if (until?.()) return true;
  }
  return false;
}

/** Drives a cart along the centreline. A simple yardstick for tests. */
export function autopilot(track: Track, cart: Cart, offset = 0, pace = 1): Controls {
  const n = track.samples.length;
  const look = Math.round((22 + cart.forward * 0.17) / track.step);
  const p = track.samples[(cart.sample + look) % n];
  const tx = p.x - p.ty * offset;
  const ty = p.y + p.tx * offset;
  let error = Math.atan2(ty - cart.y, tx - cart.x) - cart.angle;
  error = Math.atan2(Math.sin(error), Math.cos(error));
  const steer = Math.max(-1, Math.min(1, error * 3));
  return { throttle: Math.abs(error) > 0.6 ? 0.35 * pace : pace, brake: 0, steer };
}
