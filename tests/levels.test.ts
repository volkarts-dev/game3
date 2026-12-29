import { describe, expect, it } from 'vitest';
import { BOUNDS } from '../src/core/world';
import { autopilot } from '../src/race/autopilot';
import { createRace } from '../src/race/race';
import { buildTrack } from '../src/track/build';
import { LEVELS } from '../src/track/levels';
import { distanceAt } from '../src/track/query';
import { run } from './helpers';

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
