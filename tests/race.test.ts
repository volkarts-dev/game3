import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/race/autopilot';
import { IDLE } from '../src/race/controls';
import { RESCUE_AFTER } from '../src/race/guidance';
import { currentLap } from '../src/race/laps';
import { COUNTDOWN, createRace } from '../src/race/race';
import type { Race } from '../src/race/types';
import { buildTrack } from '../src/track/build';
import { FIGURE_EIGHT, LEVELS } from '../src/track/levels';
import { onGrass } from '../src/track/query';
import { run } from './helpers';

const track = buildTrack(FIGURE_EIGHT);

/** Put a cart on the centreline after the gates before that point were passed. */
function putAt(race: Race, sample: number, turned = 0) {
  const p = track.samples[sample];
  const r = race.racers[0];
  Object.assign(r.cart, { x: p.x, y: p.y, vx: 0, vy: 0, sample, angle: Math.atan2(p.ty, p.tx) + turned });
  r.gates = Math.floor((sample * track.step) / track.gateLength) + 1;
  return r;
}

const started = (players = 1, laps = 3) => {
  const race = createRace(track, Array.from({ length: players }, (_, i) => i), laps);
  race.time = 0;
  return race;
};

describe('race', () => {
  it('holds the carts during the countdown', () => {
    const race = createRace(track, [0, 1], 3);
    const x = race.racers[0].cart.x;
    run(race, COUNTDOWN - 0.1, () => ({ throttle: 1, brake: 0, steer: 0 }));
    expect(race.racers[0].cart.x).toBe(x);
    expect(race.events.filter((e) => e.type === 'light')).toHaveLength(3);
  });

  it('flags driving in the wrong direction and clears it after turning round', () => {
    const race = started();
    const r = putAt(race, 200, Math.PI);
    run(race, 0.8, () => ({ throttle: 1, brake: 0, steer: 0 }));
    expect(r.guidance).toBe('wrong-way');
    r.cart.angle += Math.PI;
    r.cart.vx = r.cart.vy = 0;
    run(race, 0.3, () => ({ throttle: 1, brake: 0, steer: 0 }));
    expect(r.guidance).toBe('ok');
  });

  it('does not flag reversing with the nose the right way round', () => {
    const race = started();
    const r = putAt(race, 200);
    run(race, 1, () => ({ throttle: 0, brake: 1, steer: 0 }));
    expect(r.cart.forward).toBeLessThan(-20);
    expect(r.guidance).toBe('ok');
  });

  it('gives no lap for crossing the start line backwards and forwards', () => {
    const race = started();
    const r = putAt(race, 10);
    expect(r.gates).toBe(1);
    for (let k = 0; k < 3; k++) {
      run(race, 1, () => ({ throttle: 0, brake: 1, steer: 0 }));
      run(race, 1, () => ({ throttle: 1, brake: 0, steer: 0 }));
    }
    expect(currentLap(race, r)).toBe(1);
    expect(r.lastLap).toBeNull();
  });

  it('does not count a lap that skips a loop at the crossing, and puts the cart back', () => {
    const race = started();
    const { first, second } = track.crossings[0];
    const r = putAt(race, first - 10);
    const gates = r.gates;
    const p = track.samples[second + 40];
    Object.assign(r.cart, { x: p.x, y: p.y, sample: second + 40, angle: Math.atan2(p.ty, p.tx) });
    run(race, 0.5, () => autopilot(track, r.cart));
    expect(r.guidance).toBe('missed-gate');
    expect(r.gates).toBe(gates);
    run(race, RESCUE_AFTER, () => IDLE);
    expect(r.guidance).toBe('ok');
    expect(r.ghost).toBeGreaterThan(0);
    expect(onGrass(track, r.cart.x, r.cart.y)).toBe(false);
  });

  it('does not count a cut across the lawn between two lanes', () => {
    const snake = buildTrack(LEVELS.find((l) => l.name === 'SNAKE')!);
    const race = createRace(snake, [0], 3);
    race.time = 0;
    const r = race.racers[0];
    // From the first upward lane straight across to the next one.
    const from = snake.samples.reduce((best, p, i) => (Math.hypot(p.x - 47, p.y - 178) < Math.hypot(snake.samples[best].x - 47, snake.samples[best].y - 178) ? i : best), 0);
    const p = snake.samples[from];
    Object.assign(r.cart, { x: p.x, y: p.y, sample: from, angle: 0, vx: 60, vy: 0 });
    r.gates = Math.floor((from * snake.step) / snake.gateLength) + 1;
    const gates = r.gates;
    run(race, 6, () => ({ throttle: 1, brake: 0, steer: 0 }), () => r.guidance === 'missed-gate');
    expect(r.guidance).toBe('missed-gate');
    expect(r.gates).toBeLessThanOrEqual(gates + 1);
  });

  it('closes the race some time after the winner is home', () => {
    const race = started(2, 1);
    const done = run(race, 60, (i) => (i === 0 ? autopilot(track, race.racers[0].cart, 11) : IDLE), () => race.over);
    expect(done).toBe(true);
    expect(race.racers[0].place).toBe(1);
    expect(race.racers[1].finishTime).toBeNull();
  });
});
