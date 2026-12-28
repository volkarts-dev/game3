import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/autopilot';
import { IDLE, type Controls } from '../src/cart';
import { FIGURE_EIGHT } from '../src/levels';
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

const crossingSamples = () => {
  const [x, y] = FIGURE_EIGHT.crossings[0];
  const near = track.samples.map((p, i) => ({ i, d: Math.hypot(p.x - x, p.y - y) }));
  const first = near.reduce((a, b) => (b.d < a.d ? b : a));
  const second = near.filter((p) => Math.abs(p.i - first.i) > 100).reduce((a, b) => (b.d < a.d ? b : a));
  return [first, second].sort((a, b) => a.i - b.i);
};

describe('track', () => {
  it('crosses itself once, at a wide angle', () => {
    const [a, b] = crossingSamples();
    expect(a.d).toBeLessThan(2);
    expect(b.d).toBeLessThan(2);
    const p = track.samples[a.i];
    const q = track.samples[b.i];
    expect(Math.abs(p.tx * q.tx + p.ty * q.ty)).toBeLessThan(0.4);
  });

  it('fits the asphalt inside the fence and keeps obstacles off it', () => {
    for (const p of track.samples) {
      expect(p.x - 27).toBeGreaterThan(BOUNDS.x0);
      expect(p.x + 27).toBeLessThan(BOUNDS.x1);
      expect(p.y - 27).toBeGreaterThan(BOUNDS.y0);
      expect(p.y + 27).toBeLessThan(BOUNDS.y1);
    }
    for (const o of FIGURE_EIGHT.obstacles) {
      expect(distanceAt(track, o.x, o.y) - o.r, `${o.kind} ${o.x},${o.y}`).toBeGreaterThan(FIGURE_EIGHT.halfWidth);
    }
  });

  it('keeps a cart on its own branch across the crossing', () => {
    for (const { i } of crossingSamples()) {
      let at = i - 25;
      for (let k = i - 25; k <= i + 25; k++) {
        at = locate(track, track.samples[k].x, track.samples[k].y, at);
        expect(Math.abs(at - k)).toBeLessThanOrEqual(1);
      }
    }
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

  it('lets four carts finish without any false warning for a clean solo run', () => {
    const solo = started(1, 3);
    expect(run(solo, 60, () => autopilot(track, solo.racers[0].cart), () => solo.over)).toBe(true);
    expect(solo.events.some((e) => e.type === 'wrong-way' || e.type === 'rescue')).toBe(false);
    expect(solo.racers[0].bestLap).toBeGreaterThan(6);
    expect(solo.racers[0].bestLap).toBeLessThan(14);

    const race = started(4, 3);
    const lanes = [-10, 10, -4, 4];
    expect(run(race, 120, (i) => autopilot(track, race.racers[i].cart, lanes[i], 1 - i * 0.04), () => race.over)).toBe(true);
    expect(race.racers.map((r) => r.place).sort()).toEqual([1, 2, 3, 4]);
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
    const [a, b] = crossingSamples();
    const r = putAt(race, a.i - 10);
    const gates = r.gates;
    const p = track.samples[b.i + 40];
    Object.assign(r.cart, { x: p.x, y: p.y, sample: b.i + 40, angle: Math.atan2(p.ty, p.tx) });
    run(race, 0.5, () => autopilot(track, r.cart));
    expect(r.guidance).toBe('missed-gate');
    expect(r.gates).toBe(gates);
    run(race, RESCUE_AFTER, () => IDLE);
    expect(r.guidance).toBe('ok');
    expect(r.ghost).toBeGreaterThan(0);
    expect(onGrass(track, r.cart.x, r.cart.y)).toBe(false);
  });

  it('closes the race some time after the winner is home', () => {
    const race = started(2, 1);
    const done = run(race, 60, (i) => (i === 0 ? autopilot(track, race.racers[0].cart, 11) : IDLE), () => race.over);
    expect(done).toBe(true);
    expect(race.racers[0].place).toBe(1);
    expect(race.racers[1].finishTime).toBeNull();
  });
});
