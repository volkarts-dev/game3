import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/autopilot';
import { IDLE, type Controls } from '../src/cart';
import { FIGURE_EIGHT, LEVELS } from '../src/levels';
import { COUNTDOWN, createRace, currentLap, RESCUE_AFTER, STEP, stepRace, type Race } from '../src/race';
import { BOUNDS, buildTrack, distanceAt, locate, onGrass } from '../src/track';

const track = buildTrack(FIGURE_EIGHT);

function run(race: Race, seconds: number, drive: (i: number) => Controls, until?: () => boolean) {
  for (let t = 0; t < seconds; t += STEP) {
    stepRace(race, race.racers.map((_, i) => drive(i)));
    if (until?.()) return true;
  }
  return false;
}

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

describe('track', () => {
  it('is a figure 8 with one wide crossing', () => {
    expect(track.crossings).toHaveLength(1);
  });

  it('keeps a cart on its own branch across the crossing', () => {
    for (const i of [track.crossings[0].first, track.crossings[0].second]) {
      let at = i - 25;
      for (let k = i - 25; k <= i + 25; k++) {
        at = locate(track, track.samples[k].x, track.samples[k].y, at);
        expect(Math.abs(at - k)).toBeLessThanOrEqual(1);
      }
    }
  });
});

const CROSSINGS: Record<string, number> = { 'BACKYARD 8': 1, 'LOOP THE LOOP': 1, CHAIN: 2 };

describe.each(LEVELS.map((level) => ({ name: level.name, level })))('$name', ({ name, level }) => {
  const t = buildTrack(level);

  it('has a clean layout', () => {
    expect(t.crossings).toHaveLength(CROSSINGS[name] ?? 0);
    for (const c of t.crossings) {
      const p = t.samples[c.first];
      const q = t.samples[c.second];
      expect(Math.abs(p.tx * q.tx + p.ty * q.ty)).toBeLessThan(0.5);
    }
    const reach = level.halfWidth + 3;
    for (const p of t.samples) {
      expect(p.x - reach).toBeGreaterThan(BOUNDS.x0);
      expect(p.x + reach).toBeLessThan(BOUNDS.x1);
      expect(p.y - reach).toBeGreaterThan(BOUNDS.y0);
      expect(p.y + reach).toBeLessThan(BOUNDS.y1);
      expect(Math.abs(1 / p.curvature)).toBeGreaterThan(level.halfWidth);
    }
    for (const o of t.obstacles) {
      expect(distanceAt(t, o.x, o.y) - o.r, `${o.kind} ${o.x},${o.y}`).toBeGreaterThan(level.halfWidth);
    }
  });

  it('keeps separate lanes apart', () => {
    const n = t.samples.length;
    const apart = Math.ceil((level.halfWidth * 4) / t.step);
    let closest = Infinity;
    for (let i = 0; i < n; i += 2) {
      const p = t.samples[i];
      if (t.crossings.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < level.halfWidth * 3.2)) continue;
      for (let j = i + apart; j < Math.min(n, i + n - apart); j += 2) {
        closest = Math.min(closest, Math.hypot(p.x - t.samples[j].x, p.y - t.samples[j].y));
      }
    }
    expect(closest).toBeGreaterThan(level.halfWidth * 2 + 6);
  });

  it('can be raced alone without false warnings, and by four carts', () => {
    const solo = createRace(t, [0], 2);
    expect(run(solo, 80, () => autopilot(t, solo.racers[0].cart), () => solo.over)).toBe(true);
    expect(solo.events.filter((e) => e.type === 'wrong-way' || e.type === 'rescue')).toEqual([]);
    expect(solo.racers[0].bestLap).toBeGreaterThan(5);

    const race = createRace(t, [0, 1, 2, 3], 2);
    const lanes = [-8, 8, -3, 3];
    expect(run(race, 120, (i) => autopilot(t, race.racers[i].cart, lanes[i], 1 - i * 0.04), () => race.over)).toBe(true);
    expect(race.racers.every((r) => r.finishTime !== null)).toBe(true);
  });
});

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
