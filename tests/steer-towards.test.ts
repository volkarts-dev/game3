import { describe, expect, it } from 'vitest';
import { createRace, STEP } from '../src/race/race';
import { HeadingDriver } from '../src/race/steer-towards';
import { buildTrack } from '../src/track/build';
import { FIGURE_EIGHT, LEVELS } from '../src/track/levels';
import { run } from './helpers';

const track = buildTrack(FIGURE_EIGHT);

/** A thumb that always points a little further along the track. */
function thumb(race: ReturnType<typeof createRace>, driver: HeadingDriver) {
  const { cart } = race.racers[0];
  const { samples, step } = race.track;
  const p = samples[(cart.sample + Math.round((24 + Math.max(0, cart.forward) * 0.16) / step)) % samples.length];
  return driver.controls(cart, { angle: Math.atan2(p.y - cart.y, p.x - cart.x), power: 1 }, STEP);
}

describe('driving by dragging', () => {
  it.each(LEVELS.map((level) => ({ name: level.name, level })))('gets round $name', ({ level }) => {
    const race = createRace(buildTrack(level), [0], 1);
    const driver = new HeadingDriver();
    expect(run(race, 40, () => thumb(race, driver), () => race.over)).toBe(true);
    expect(race.events.some((e) => e.type === 'rescue' || e.type === 'wrong-way')).toBe(false);
  });

  it('turns round when dragged behind the cart', () => {
    const race = createRace(track, [0], 1);
    race.time = 0;
    const { cart } = race.racers[0];
    const p = track.samples[200];
    Object.assign(cart, { x: p.x, y: p.y, sample: 200, angle: Math.atan2(-p.ty, -p.tx) });
    race.racers[0].gates = Math.floor((200 * track.step) / track.gateLength) + 1;
    const driver = new HeadingDriver();
    run(race, 3, () => thumb(race, driver));
    expect(Math.cos(cart.angle) * track.samples[cart.sample].tx + Math.sin(cart.angle) * track.samples[cart.sample].ty).toBeGreaterThan(0.7);
    expect(cart.forward).toBeGreaterThan(50);
  });

  it('backs off when its nose is against the fence', () => {
    const race = createRace(track, [0], 1);
    race.time = 0;
    const { cart } = race.racers[0];
    Object.assign(cart, { x: 320, y: 42, angle: -Math.PI / 2 });
    const driver = new HeadingDriver();
    // The player wants to go right along the fence.
    run(race, 3, () => driver.controls(cart, { angle: 0, power: 1 }, STEP), () => cart.x > 380);
    expect(cart.x).toBeGreaterThan(380);
  });

  it('rolls out when the thumb is lifted', () => {
    const race = createRace(track, [0], 1);
    race.time = 0;
    const driver = new HeadingDriver();
    expect(driver.controls(race.racers[0].cart, null, STEP)).toEqual({ throttle: 0, brake: 0, steer: 0 });
  });
});
